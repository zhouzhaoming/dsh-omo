import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";

const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-lifetime-[a-f0-9]{8}$/);
const records = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const requests = records(fs.readFileSync(join(home, "fixture.jsonl"), "utf8"));
const dir = join(home, "sessions"),
  data = {},
  children = [];
const timeout = (text) => text?.match(/backgroundTask\.(\w+)/)?.[1];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...events] = records(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const turns = get("turn/end").map((t) => t.reason.kind);
  const calls = get("tool/call");
  const key = JSON.stringify(users).match(
    /OMO_TEST_(?:LIFE|CLOCK)_([A-Z]+)/,
  )?.[1];
  assert.ok(key);
  if (h.parentSession) {
    children.push({
      id: h.id,
      parent: h.parentSession,
      key,
      turns,
      tools: calls.map((c) => c.name),
    });
    continue;
  }
  assert.ok(!data[key]);
  assert.deepEqual(
    turns,
    Array(["REOPEN", "TIMERS"].includes(key) ? 2 : 1).fill("completed"),
    key,
  );
  const req = requests.filter(
    (r) => r.tag === "OMO_TEST_LIFE_" + key && r.tools.length,
  );
  assert.ok(req.length > 0);
  const hasTools = key !== "OFF";
  for (const r of req)
    for (const tool of ["background_output", "background_cancel"])
      assert.equal(r.tools.includes(tool), hasTools, key);
  const answers = get("tool/result");
  const ids = [],
    replies = [],
    cancelled = [];
  for (const call of calls) {
    const r = answers.find((x) => x.message.toolCallId === call.callId);
    assert.ok(r && !r.message.isError, key);
    const body = r.message.content[0].text;
    if (call.name === "subagent") {
      const args = JSON.parse(call.arguments);
      assert.equal(args.run_in_background, true);
      assert.ok(
        r.meta.sessionId &&
          body.includes("background_task_id: " + r.meta.sessionId),
      );
      ids.push(r.meta.sessionId);
    } else if (call.name === "background_output") {
      const {
        task_id: id,
        agent,
        status,
        elapsedMs,
        timeoutReason,
        output,
      } = JSON.parse(body);
      assert.equal(agent, "oracle");
      assert.equal(id, r.meta.sessionId);
      assert.equal(JSON.parse(call.arguments).task_id, id);
      replies.push({
        id,
        status,
        elapsedMs,
        timeoutKey: timeout(timeoutReason),
        output,
      });
    } else {
      assert.equal(call.name, "background_cancel");
      cancelled.push(...JSON.parse(body).requested);
    }
  }
  const notices = users
    .filter((m) => m.source.kind === "subagent-settled")
    .map((m) => ({
      id: m.source.senderSessionId,
      reason: m.source.stopReason,
      timeoutKey: timeout(JSON.stringify(m.content)),
    }));
  data[key] = { id: h.id, turns, hasTools, ids, replies, cancelled, notices };
}
assert.deepEqual(Object.keys(data).sort(), [
  "CANCEL",
  "ERROR",
  "FAST",
  "OFF",
  "REOPEN",
  "TIMERS",
]);
assert.equal(children.length, 8);
for (const [key, row] of Object.entries(data)) {
  const { ids, replies, notices } = row;
  const owned = children.filter((c) => c.parent === row.id);
  assert.equal(ids.length, { OFF: 0, TIMERS: 4, REOPEN: 2 }[key] ?? 1, key);
  assert.deepEqual(
    [...new Set(ids)].sort(),
    owned.map((c) => c.id).sort(),
    key,
  );
  assert.deepEqual(notices.map((n) => n.id).sort(), ids.slice().sort(), key);
  assert.deepEqual(row.cancelled, key === "CANCEL" ? ids : []);
  const sequence = key === "TIMERS" ? [1, 2, 3, 0, 0] : ids.map((id, i) => i);
  assert.deepEqual(
    replies.map((r) => r.id),
    sequence.map((i) => ids[i]),
    key,
  );
  for (const child of owned) {
    assert.equal(
      child.key,
      key === "TIMERS"
        ? ["FAST", "NEVER", "TOOLED", "STREAM"][ids.indexOf(child.id)]
        : key,
    );
    const status =
      {
        CANCEL: "aborted",
        ERROR: "error",
        NEVER: "aborted",
        TOOLED: "aborted",
      }[child.key] ?? "completed";
    const expected = {
      NEVER: "messageStalenessTimeoutMs",
      TOOLED: "staleTimeoutMs",
    }[child.key];
    assert.deepEqual(
      child.turns,
      Array(key === "REOPEN" ? 2 : 1).fill(status),
      child.key,
    );
    assert.deepEqual(child.tools, child.key === "TOOLED" ? ["glob"] : []);
    for (const n of notices.filter((n) => n.id === child.id)) {
      assert.equal(n.reason, status);
      assert.equal(n.timeoutKey, expected);
    }
    for (const r of replies.filter((r) => r.id === child.id)) {
      assert.equal(r.status, status, child.key);
      assert.equal(r.timeoutKey, expected);
      if (key === "TIMERS" && child.key === "FAST")
        assert.equal(r.elapsedMs, undefined);
      else if (key === "TIMERS")
        assert.ok(r.elapsedMs >= 60000 && r.elapsedMs < 76000, child.key);
      else assert.ok(r.elapsedMs >= 0 && r.elapsedMs < 12000, child.key);
      if (child.key === "STREAM") assert.match(r.output, /^LIVE( step){8}$/);
      else if (status === "completed") assert.equal(r.output, "OMO_SMOKE");
      else assert.equal(r.output, undefined);
    }
  }
}
assert.equal(data.REOPEN.ids[0], data.REOPEN.ids[1]);
assert.equal(
  requests.filter((r) => r.tag === "OMO_TEST_CLOCK_AGAIN" && r.tools.length)
    .length,
  1,
);
fs.writeFileSync(
  join(home, "lifetime.json"),
  JSON.stringify({ data, children }, null, 2) + "\n",
);
console.log(
  "Verified background deadlines, activity, cleanup, native errors, cancellation, cold reopen and off mode in six DSH sessions",
);
