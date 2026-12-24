import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-teams-[a-f0-9]{8}$/);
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
  const tag = JSON.stringify(users).match(/OMO_TEST_(?:CREW|PEER)_[A-Z]+/)?.[0];
  assert.ok(tag, header.id);
  const key = tag.split("_").at(-1);
  const req = requests.filter((q) => q.tag === tag && q.omo);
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
  const mail = users
    .filter((m) => m.source?.kind === "agent-message")
    .flatMap((m) => m.content.map((c) => c.text))
    .filter((s) => s.includes("shutdown_"));
  const row = {
    session: header.id,
    parent: header.parentSession,
    turns: get("turn/end").map((t) => t.reason.kind),
    modes: get("team/mode").map((e) => e.enabled),
    results,
    mail: mail.map((s) => s.match(/shutdown_(request|approved|rejected)/)?.[0]),
    tools: [
      ...new Set(
        req.flatMap((r) => r.tools.filter((t) => t.startsWith("team_"))),
      ),
    ].sort(),
    header: req.some((r) => r.team_status),
    requests: req.map((q) => [q.model, q.effort, q.categories]),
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
  join(root, "teams.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 17);
assert.equal(children.length, 9);
const result = (key, i) => cases[key].results[i].value;
for (const [k, row] of Object.entries(cases)) {
  assert.deepEqual(row.turns, ["completed"], k);
  if (["TOOL", "DEFAULT", "OFF", "READONLY"].includes(k)) {
    assert.ok(!row.tools.includes("team_create"));
    assert.equal(row.results.length, 0);
    continue;
  }
  assert.equal(row.header, k !== "HOOK", k);
  if (row.children) {
    const child = row.children[0],
      created = result(k, 0).runtimeState;
    assert.equal(created.leadSessionId, row.session);
    assert.equal(created.members[1].sessionId, child.session);
    assert.ok(
      !child.tools.includes("team_create") &&
        !child.tools.includes("team_delete"),
    );
    if (k !== "NAMED")
      assert.deepEqual(child.requests[0], ["omo-think", "high", ["quick"]], k);
  }
}
for (const [k, pattern] of Object.entries({
  CAPACITY: /capacity/,
  ROUTE: /oracle.*read-only/,
  DENIED: /permission denied: subagent/,
  LIMIT: /member limit/,
})) {
  assert.match(result(k, 0), pattern);
  assert.equal(cases[k].children, undefined);
}
assert.deepEqual(cases.DENIED.modes, [true, false]);
const flow = cases.FLOW;
assert.deepEqual(flow.modes, [true, false]);
assert.equal(result("FLOW", 0).teamRunId, result("FLOW", 1).teamRunId);
assert.equal(result("FLOW", 2)[0].scope, "project");
assert.equal(result("FLOW", 3).id, "task-1");
assert.equal(result("FLOW", 4).tasks.pending, 1);
assert.match(result("FLOW", 5), /Unknown team run/);
assert.match(result("FLOW", 6), /request missing/);
assert.equal(result("FLOW", 7).status, "shutdown_requested");
assert.equal(result("FLOW", 9).status, "shutdown_rejected");
assert.match(result("FLOW", 10), /still active/);
assert.equal(result("FLOW", 12).status, "shutdown_approved");
const final = result("FLOW", 14);
assert.equal(final.shutdownRequests.length, 2);
assert.equal(final.shutdownRequests[0].rejectedReason, "one check pending");
assert.ok(final.shutdownRequests[1].approvedAt);
assert.equal(final.members[1].status, "shutdown_approved");
assert.equal(result("FLOW", 15).deleted, true);
assert.deepEqual(result("FLOW", 16), []);
assert.deepEqual(flow.children[0].mail, [
  "shutdown_request",
  "shutdown_request",
]);
assert.deepEqual(cases.MEMBER.mail, ["shutdown_approved"]);
assert.equal(cases.MEMBER.children[0].results[0].tool, "team_approve_shutdown");
assert.equal(result("MEMBER", 2).members[1].status, "shutdown_approved");
assert.equal(result("MEMBER", 3).deleted, true);
assert.equal(result("NAMED", 0).runtimeState.members[1].role, "atlas");
assert.equal(result("NAMED", 1)[0].scope, "user");
assert.equal(result("NAMED", 3).deleted, true);
assert.equal(cases.NAMED.results[4].failed, false);
assert.equal(result("NAMED", 5)[0].status, "not-started");
assert.deepEqual(cases.NAMED.modes, [true]);
assert.equal(result("KEYWORD", 2).deleted, true);
assert.equal(result("HOOK", 2).deleted, true);
assert.equal(result("FAILED", 1).members[1].status, "errored");
assert.deepEqual(cases.FAILED.children[0].turns, ["error"]);
assert.match(result("FORCE", 1), /still active/);
assert.equal(result("FORCE", 2).deleted, true);
assert.deepEqual(cases.FORCE.children[0].turns, ["aborted"]);
assert.match(result("GUARD", 1), /permission denied: send_message/);
assert.equal(result("GUARD", 2).shutdownRequests.length, 0);
assert.equal(result("GUARD", 3).deleted, true);
assert.match(result("MAIL", 1), /payload limit/);
assert.match(result("MAIL", 2), /unread limit/);
assert.equal(cases.MAIL.results[3].failed, false);
assert.equal(cases.MAIL.children[0].turns.length, 2);
const mail = result("MAIL", 4);
assert.equal(mail.bounds.maxMemberTurns, 27);
assert.equal(mail.bounds.maxMessagesPerRun, 42);
assert.equal(mail.bounds.maxWallClockMinutes, 17);
assert.equal(mail.bounds.maxParallelMembers, mail.concurrency.limit);
assert.equal(result("MAIL", 5).deleted, true);
console.log(
  "Verified DSH team lifecycle, mode ownership, admission and native inbox delivery",
  Object.keys(cases).length,
  children.length,
);
