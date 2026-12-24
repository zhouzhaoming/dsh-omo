import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-workflow-[a-f0-9]{8}$/);
const lines = (s) => s.trim().split(/\r?\n/).map(JSON.parse);
const requests = lines(fs.readFileSync(join(root, "fixture.jsonl"), "utf8"));
const dir = join(root, "sessions"),
  cases = {},
  children = [];
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((x) => basename(x) === "session.v4.jsonl.zstd")) {
  const events = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, f))).toString(),
  );
  const header = events[0];
  assert.equal(header.cwd, join(root, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const tag = JSON.stringify(users).match(
    /OMO_TEST_(?:WORKFLOW|PLANNING)_[A-Z]+/,
  )?.[0];
  assert.ok(tag, header.id);
  const key = tag.split("_").at(-1);
  const req = requests.filter(
    (q) =>
      (q.tag === tag ||
        (key === "RESUME" &&
          header.parentSession &&
          q.tag === "OMO_TEST_PLANNING_FOLLOW")) &&
      (key === "OFF" ? q.tools.includes("todo_write") : q.omo) &&
      (key !== "MENTION" || q.plan_context === !!header.parentSession),
  );
  const calls = get("tool/call"),
    answers = get("tool/result").map((r) => r.message);
  const results = calls.map((c) => {
    const a = answers.find((a) => a.toolCallId === c.callId);
    assert.ok(a, c.name);
    const value = a.content.map((b) => b.text).join("\n");
    let result = value;
    try {
      result = JSON.parse(value);
    } catch {}
    return { tool: c.name, failed: !!a.isError, value: result };
  });
  const row = {
    session: header.id,
    parent: header.parentSession,
    turns: get("turn/end").map((t) => t.reason.kind),
    modes: get("team/mode").map((e) => e.enabled),
    results,
    tools: [
      ...new Set(
        req.flatMap((r) => r.tools.filter((t) => t.startsWith("team_"))),
      ),
    ].sort(),
    todoWrites: get("todo/write").length,
    routingNotice: get("user/message")
      .filter(
        (m) =>
          m.source?.kind === "dsh-omo" && m.source?.summary?.includes("GPT"),
      )
      .map((m) => (m.source.summary.includes("切换至") ? "redirect" : "keep")),
    plan: req.some((q) => q.plan_context),
    custom: req.some((q) => q.plan_custom),
    format: req.some((q) => q.todo_format),
    board: req.some((q) => q.board_adapter),
    requests: req.map((q) => [q.model, q.effort]),
    appends: get("user/message")
      .map((m) => JSON.stringify(m.content))
      .filter((t) => t.includes("Plan well for ultrawork execution."))
      .map((t) => t.includes("Use TDD-oriented planning.")),
  };
  if (row.parent) children.push(row);
  else {
    assert.ok(!cases[key]);
    cases[key] = row;
  }
}
for (const child of children) {
  const parent = Object.values(cases).find(
    (row) => row.session === child.parent,
  );
  assert.ok(parent);
  (parent.children ??= []).push(child);
}
fs.writeFileSync(
  join(root, "workflow.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 24);
for (const key of ["STAY", "UNBOUND", "GPTDISABLED"]) {
  assert.deepEqual(cases[key].requests[0], ["gpt-5.2", null], key);
  assert.deepEqual(
    cases[key].routingNotice,
    key === "GPTDISABLED" ? [] : ["keep"],
    key,
  );
}
assert.deepEqual(cases.SWITCH.routingNotice, ["redirect"]);
assert.deepEqual(cases.SWITCH.requests[0], ["gpt-5.5-omo-test", "high"]);
assert.deepEqual(cases.HIGH.requests[0], ["gpt-5.5-omo-test", "high"]);
assert.deepEqual(cases.VARIANT.requests[0], ["gpt-5.5-omo-test", "medium"]);
assert.deepEqual(cases.SIX.requests[0], ["gpt-6", "high"]);
assert.deepEqual(cases.UNSUPPORTED.requests[0], ["gpt-6-disabled", null]);
assert.ok(!fs.existsSync(join(root, "work", "forbidden.ts")));
for (const [key, row] of Object.entries(cases)) {
  assert.deepEqual(row.turns, ["completed"], key);
  assert.equal(row.format, !["OFF", "HOOK"].includes(key), key);
  assert.equal(
    row.board,
    ["BOARD", "NATIVE", "HOOK", "PERMISSION"].includes(key),
    key,
  );
}
const { BOARD, NATIVE, PERMISSION, PLAN, NOTDD, RESUME, CUSTOM, MENTION } =
  cases;
assert.equal(BOARD.results.length, 12);
assert.deepEqual(
  BOARD.results.flatMap((r, i) => (r.failed ? [i] : [])),
  [2, 6],
);
assert.equal(BOARD.results[11].value.tasks.length, 2);
assert.equal(
  BOARD.results[11].value.tasks.every((t) => t.status === "completed"),
  true,
);
assert.equal(NATIVE.results[0].failed, false);
assert.equal(NATIVE.results[1].failed, true);
assert.match(NATIVE.results[1].value, /team_task_list/);
for (const key of ["OFF", "HOOK", "STANDARD"])
  assert.equal(cases[key].results[1].value, "QA_LEGACY_READER", key);
assert.match(
  PERMISSION.results[0].value,
  /permission denied: team_task_create/,
);
for (const key of ["HOOK", "OFF", "STANDARD"])
  assert.equal(cases[key].todoWrites, 1, key);
for (const key of ["ROLE", "DISABLE", "REPLACE", "SELF"]) {
  assert.ok(!cases[key].children && cases[key].results[0].failed, key);
}
for (const row of [PLAN, NOTDD, MENTION, RESUME]) {
  assert.equal(row.children.length, 1);
  const [child] = row.children;
  assert.equal(child.plan, true);
  assert.deepEqual(child.requests[0], ["omo-think", "high"]);
  assert.deepEqual(
    child.appends,
    row === NOTDD ? [false] : row === RESUME ? [true, true] : [true],
  );
}
assert.deepEqual(RESUME.children[0].turns, ["completed", "completed"]);
assert.equal(PLAN.children[0].results[0].failed, true);
assert.equal(CUSTOM.children[0].custom, true);
assert.equal(CUSTOM.children[0].plan, false);
assert.equal(cases.MAIN.plan, false);
console.log(
  "Verified shared DSH board, scoped todos, explicit planner and native continuation",
  Object.keys(cases).length,
  children.length,
);
