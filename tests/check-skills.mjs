import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-skills-[a-f0-9]{8}$/);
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
  const tag = JSON.stringify(users).match(/OMO_TEST_GESTURE_[A-Z]+/)?.[0];
  assert.ok(tag, header.id);
  const key = tag.split("_").at(-1);
  const req = requests.filter((q) => q.tag === tag && q.tools.length);
  const calls = get("tool/call"),
    answers = get("tool/result");
  const results = calls.map((c) => {
    const { message: a, meta } = answers.find(
      (a) => a.message.toolCallId === c.callId,
    );
    assert.ok(a, c.name);
    return {
      tool: c.name,
      failed: !!a.isError,
      ...(c.name === "subagent" ? { meta, args: JSON.parse(c.arguments) } : {}),
      ...(a.isError ? { error: a.content.map((b) => b.text).join("\n") } : {}),
    };
  });
  const meta = join(root, "meta-" + header.id + ".json");
  const row = {
    session: header.id,
    parent: header.parentSession,
    turns: get("turn/end").map((t) => t.reason.kind),
    metadata: fs.existsSync(meta)
      ? JSON.parse(fs.readFileSync(meta, "utf8"))
      : undefined,
    results,
    injected: users
      .filter((m) => m.source?.kind === "skill-invocation")
      .map((m) => m.source.name),
    requests: get("request/header").map((h) => [
      h.header.config.model,
      h.header.config.reasoningEffort ?? null,
    ]),
  };
  if (row.parent) {
    const body = users
      .flatMap((m) => m.content)
      .map((part) => part.text)
      .join("\n");
    row.skills = Array.from(
      body.matchAll(/<skill name="([^"]+)">/g),
      (m) => m[1],
    );
    row.nativeContent =
      body.includes("NATIVE_PRIORITY_OK") && !body.includes("OMO_SHADOW_BODY");
    row.omoContent = body.includes("QA_GESTURE_BODY");
    children.push(row);
  } else {
    assert.ok(!cases[key]);
    cases[key] = {
      ...row,
      delegationTools: req[0]?.tools.filter((n) =>
        ["subagent", "task", "ask", "background_output"].includes(n),
      ),
      notifications: get("agent/inbox/spliced").flatMap((e) =>
        (e.inserted ?? [])
          .filter(
            (m) =>
              m.source?.kind === "subagent-settled" &&
              m.source.stopReason === "completed",
          )
          .map((m) => ({
            session: m.source.senderSessionId,
            target: e.target,
          })),
      ),
      observations: req.map((q) => ({
        model: q.model,
        hint: q.skill_hint,
        description: q.skill_description,
        body: q.skill_body,
        delegated: q.skill_routed,
        blocked: q.skill_blocked,
        native: q.native_priority,
      })),
    };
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
  join(root, "skills.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 20);
assert.equal(children.length, 3);
for (const key of ["BACKGROUND", "CATEGORY", "NOROUTE", "NOSKILL"]) {
  assert.deepEqual(cases[key].delegationTools, ["subagent"]);
  assert.equal(cases[key].results[0].tool, "subagent");
}
for (const key of ["BACKGROUND", "CATEGORY"]) {
  const { children, results } = cases[key];
  const [call] = results;
  assert.equal(call.failed, false);
  assert.equal(children.length, 1);
  assert.deepEqual(children[0].turns, ["completed"]);
  assert.equal(call.meta.sessionId, children[0].session);
  assert.deepEqual(children[0].skills, call.args.load_skills);
}
const bg = cases.BACKGROUND;
assert.equal(bg.results[0].meta.agent, "explore");
assert.equal(bg.results[0].meta.backgroundTaskId, bg.children[0].session);
assert.equal(bg.results.length, 1);
assert.equal(bg.notifications.length, 1);
assert.equal(bg.notifications[0].session, bg.children[0].session);
assert.ok(["next-turn", "next-step"].includes(bg.notifications[0].target));
assert.ok(bg.children[0].omoContent && bg.children[0].nativeContent);
assert.equal(cases.CATEGORY.results[0].meta.category, "quick");
assert.equal(cases.CATEGORY.results[0].meta.agent, "sisyphus-junior");
assert.deepEqual(cases.CATEGORY.children[0].skills, ["hyperplan"]);
assert.match(
  cases.NOROUTE.results[0].error,
  /exactly one enabled auxiliary role or category/,
);
assert.match(cases.NOSKILL.results[0].error, /技能不可用/);
for (const key of ["NOROUTE", "NOSKILL"])
  assert.equal(cases[key].children, undefined);
assert.deepEqual(cases.DIRECT.metadata, {
  source: "QA",
  argumentHint: "QA_GESTURE_HINT",
  license: "MIT",
  compatibility: "DSH",
});
assert.deepEqual(cases.DENY.metadata.allowedTools, ["read"]);
assert.equal(cases.CHILD.metadata.role, "oracle");
assert.equal(cases.MODEL.metadata.model.reasoningEffort, "high");
const last = (k) => cases[k].observations.at(-1);
for (const [k, row] of Object.entries(cases)) {
  // A completion delivered after the root is idle starts its own DSH turn.
  const extraTurn =
    k === "BACKGROUND" && bg.notifications[0].target === "next-turn";
  assert.deepEqual(row.turns, Array(extraTurn ? 2 : 1).fill("completed"), k);
  assert.ok(row.requests.length);
  assert.deepEqual(
    row.requests[0],
    k === "MODEL" ? ["omo-think", "high"] : ["omo-fixture", null],
    k,
  );
}
assert.deepEqual(cases.DIRECT.injected, ["qa-check"]);
assert.ok(last("DIRECT").body);
assert.equal(last("CHILD").delegated, true);
assert.deepEqual(cases.CHILD.injected, []);
assert.equal(last("CHILD").body, false);
assert.deepEqual(cases.CHILD.children[0].requests, [["omo-think", "high"]]);
assert.ok(
  cases.CHILD.observations.some((x) => x.model === "omo-think" && x.body),
);
assert.match(cases.DENY.results[0].error, /does not allow tool: glob/);
assert.match(cases.EMPTY.results[0].error, /does not allow tool: glob/);
assert.equal(cases.FREE.results[0].failed, false);
for (const k of ["GATED", "MISMATCH", "UNKNOWN"]) {
  assert.ok(last(k).blocked && !last(k).body, k);
  assert.deepEqual(cases[k].injected, [], k);
}
for (const k of ["OVERRIDE", "DISABLE", "ALLOW"]) {
  assert.match(cases[k].results[0].error, /unknown or no longer available/);
  assert.ok(!last(k).body);
}
assert.equal(last("NATIVE").native, true);
assert.ok(last("ARGS").body && last("ARGS").hint && last("ARGS").description);
assert.ok(!last("OFF").body && !last("OFF").description);
assert.deepEqual(cases.EXCLUDED.injected, []);
assert.ok(!last("EXCLUDED").body && !last("EXCLUDED").delegated);
console.log(
  "Verified native DSH skill registration, model, role, tools and scope",
  Object.keys(cases).length,
  children.length,
);
