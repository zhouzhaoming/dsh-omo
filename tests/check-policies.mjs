import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";

const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-policies-[a-f0-9]{8}$/);
const lines = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const dir = join(root, "sessions");
const requests = lines(fs.readFileSync(join(root, "fixture.jsonl"), "utf8"));
const results = {};
const children = [];
for (const path of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const log = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, path))).toString(),
  );
  assert.equal(log[0].cwd, join(root, "work"));
  const get = (type) => log.filter((e) => e.type === type).map((e) => e.data);
  if (log[0].parentSession) {
    const turns = get("turn/end").map((t) => t.reason.kind);
    children.push({
      session: log[0].id,
      parent: log[0].parentSession,
      tools: get("tool/call").map((t) => t.name),
      outcome: turns[0],
      turns,
      continued: JSON.stringify(get("user/message")).includes(
        "OMO_TEST_AFTER_RECOVERY",
      ),
    });
    continue;
  }
  const tag = JSON.stringify(get("user/message")).match(
    /OMO_TEST_([A-Z_]+)/,
  )[1];
  assert.ok(!Object.hasOwn(results, tag));
  const fixture = requests.filter((q) => q.tag === "OMO_TEST_" + tag);
  const action = get("tool/call");
  const answers = get("tool/result").map((r) => r.message);
  const row = (results[tag] = {
    session: log[0].id,
    models: get("request/header").map((h) => h.header.config.model),
    efforts: get("request/header").map(
      (h) => h.header.config.reasoningEffort ?? null,
    ),
    nativeSelection: get("model/selection").map((m) => [
      m.model,
      m.reasoningEffort ?? null,
    ]),
    shellHint: get("user/message").some(
      (m) =>
        m.source?.kind === "dsh-omo" &&
        JSON.stringify(m.content).includes("Prefer the Read tool"),
    ),
    breakerNotified: answers.some((a) =>
      /以相同参数调用|工具调用达到/.test(JSON.stringify(a.content)),
    ),
    git: fixture.some((q) => q.git_env),
    footer: fixture.some((q) => q.git_footer),
    coauthor: fixture.some((q) => q.git_coauthor),
    turns: get("turn/end").map((e) => e.reason.kind),
    failures: get("turn/end")
      .map((e) => e.reason.error)
      .filter(Boolean)
      .map((e) => [e.code, e.status]),
    tools: action.map(
      (t) =>
        (answers.find((a) => a.toolCallId === t.callId)?.isError ? "!" : "") +
        t.name,
    ),
    summaries: fixture.filter((q) => q.summary).map((q) => q.model),
    attemptCodes: get("assistant/attempt").flatMap((a) =>
      a.stream.map((s) => s.chunk?.reason?.failure?.code).filter(Boolean),
    ),
    prunes: get("compaction/prune").length,
    compactions: get("compaction/end").length,
    checkpoint: fixture.some((q) => q.checkpoint && !q.summary),
    roleAfter: fixture.some((q) => q.checkpoint && !q.summary && q.omo),
    pruned: fixture.some((q) => q.pruned),
    description: fixture.some((q) => q.policy_description),
    visible: fixture.some((q) => q.policy_skill),
    hiddenLeaked: fixture.some((q) => q.policy_private),
  });
  // Pruning appends a replacement tool result with the same toolCallId.
  // Validate the distinct logical pairs as well as the replacement event.
  assert.equal(new Set(answers.map((a) => a.toolCallId)).size, action.length);
  assert.equal(answers.length, action.length + row.prunes);
  assert.ok(
    answers.every((a) => action.some((t) => a.toolCallId === t.callId)),
  );
  assert.ok(
    action.every((t) => answers.some((a) => a.toolCallId === t.callId)),
  );
  assert.ok(!row.hiddenLeaked);
  console.log(tag, row.turns, row.efforts, row.tools);
}
assert.equal(Object.keys(results).length, 23);
assert.equal(children.length, 4);
for (const [tag, calls, outcome] of [
  ["BREAK_REPEAT", 5, "aborted"],
  ["BREAK_DISABLED", 7, "completed"],
  ["BREAK_TOTAL", 10, "aborted"],
]) {
  const row = results[tag];
  const child = children.find(
    (c) => c.parent === row.session && c.tools.includes("glob"),
  );
  assert.ok(child, tag);
  assert.deepEqual(child.tools, Array(calls).fill("glob"));
  assert.equal(child.outcome, outcome);
  assert.equal(row.breakerNotified, outcome === "aborted");
  assert.deepEqual(row.turns, ["completed"]);
  row.child = child;
  if (tag === "BREAK_REPEAT") {
    const follow = children.find(
      (c) => c.parent === row.session && c.session !== child.session,
    );
    assert.equal(follow?.outcome, "completed");
    assert.deepEqual(row.tools, ["subagent", "subagent", "subagent"]);
    assert.ok(child.continued);
    assert.deepEqual(child.turns, ["aborted", "completed"]);
    row.newChild = follow;
  }
}
for (const [tag, effort] of Object.entries({
  THINK_NATIVE: "high",
  THINK_DISABLED: null,
  THINK_CODE: null,
  THINK_UNSUPPORTED: null,
  THINK_EXPLICIT: "low",
}))
  assert.equal(results[tag].efforts[0], effort, tag);
assert.deepEqual(results.THINK_NATIVE.nativeSelection.slice(0, 3), [
  ["omo-think", null],
  ["omo-think", "high"],
  ["omo-think", null],
]);
assert.ok(results.SHELL_READ.shellHint && !results.SHELL_OFF.shellHint);
for (const key of ["SHELL_READ", "SHELL_OFF"])
  assert.deepEqual(results[key].tools, ["pwsh"]);
assert.ok(
  results.GIT_CONFIG.git &&
    results.GIT_CONFIG.footer &&
    !results.GIT_CONFIG.coauthor,
);
assert.ok(results.GIT_DEFAULT.coauthor && !results.GIT_DEFAULT.footer);
assert.deepEqual(results.BROWSER_PROVIDER.tools, ["skill"]);
assert.deepEqual(results.BROWSER_UNSELECTED.tools, ["!skill"]);
for (const [tag, count] of Object.entries({
  ROUTE_DENY: 1,
  ROUTE_ONE: 2,
  ROUTE_TWO: 3,
  ROUTE_DISABLED: 1,
})) {
  const row = results[tag];
  assert.deepEqual(
    row.models,
    ["omo-think", "gpt-5.5-omo-test", "omo-fixture"].slice(0, count),
  );
  assert.deepEqual(row.turns, ["error", "error", "completed"].slice(0, count));
  assert.ok(
    row.failures.every(([code, status]) => code === "SERVER" && status === 503),
  );
}
assert.ok(
  results.SKILL_POLICY_PUBLIC.description &&
    results.SKILL_POLICY_PUBLIC.visible,
);
assert.deepEqual(results.SKILL_POLICY_PUBLIC.tools, ["skill"]);
assert.deepEqual(results.SKILL_POLICY_INTERNAL.tools, ["!skill"]);
assert.equal(results.PRESSURE_OFF.compactions, 0);
assert.deepEqual(results.OVERFLOW.attemptCodes, ["CONTEXT_WINDOW_EXCEEDED"]);
assert.ok(results.OVERFLOW.pruned && results.OVERFLOW.prunes === 1);
assert.deepEqual(results.OVERFLOW.tools, ["todo_write", "read", "glob"]);
for (const tag of ["PRESSURE", "OVERFLOW"]) {
  const row = results[tag];
  assert.ok(row.compactions && row.checkpoint && row.roleAfter);
  assert.ok(row.summaries.includes("omo-think"));
  assert.equal(row.turns.at(-1), "completed");
}
fs.writeFileSync(
  join(root, "policies.json"),
  JSON.stringify(results, null, 2) + "\n",
);
