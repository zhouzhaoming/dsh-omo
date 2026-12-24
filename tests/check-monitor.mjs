import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-monitor-[a-f0-9]{8}$/);
const lines = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const dir = join(root, "sessions");
const requests = lines(fs.readFileSync(join(root, "fixture.jsonl"), "utf8"));
const cases = {};
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const events = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  assert.equal(events[0].cwd, join(root, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const key = JSON.stringify(users).match(/OMO_TEST_MON_([A-Z_]+)/)[1];
  const req = requests.filter((q) => q.tag === "OMO_TEST_MON_" + key);
  assert.ok(!Object.hasOwn(cases, key));
  const calls = get("tool/call"),
    answers = get("tool/result").map((r) => r.message);
  const results = calls.map((c) => {
    const result = answers.find((a) => a.toolCallId === c.callId);
    assert.ok(result, key + " " + c.name);
    const text = result.content.map((b) => b.text).join("\n");
    let value = text;
    if (text.startsWith("{")) value = JSON.parse(text);
    return { tool: c.name, failed: !!result.isError, value };
  });
  const allNotices = users
    .filter((m) => m.source?.kind === "dsh-omo")
    .flatMap((m) => m.content.map((c) => c.text))
    .filter((s) => s.includes("[OMO MONITOR OUTPUT]"));
  const registered = get("job/registered"),
    settled = get("job/settled");
  const jobs = registered.map((j) => {
    const end = settled.find((e) => e.jobId === j.jobId);
    assert.equal(j.owner, events[0].id);
    assert.equal(j.kind, "pwsh");
    return {
      id: j.jobId,
      status: end?.status,
      reason: end?.cause,
      detail: end?.detail,
      durationMs: end?.finishedAt - j.startedAt,
    };
  });
  const tools = [
    ...new Set(
      req.flatMap((q) => q.tools.filter((name) => name.startsWith("monitor_"))),
    ),
  ].sort();
  cases[key] = {
    tools,
    jobs,
    results,
    active: req.some((r) => r.monitor_status),
    received: req.some((r) => r.monitor_notice),
    notices: allNotices,
    turns: get("turn/end").map((e) => e.reason.kind),
  };
}
fs.writeFileSync(
  join(root, "monitor.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
console.log(Object.keys(cases).length + " monitor scenarios");
for (const [name, c] of Object.entries(cases)) {
  assert.equal(c.turns.at(-1), "completed", name);
  assert.ok(
    c.jobs.every((j) => !!j.status),
    name + " leaked a native job",
  );
  for (const item of c.results.filter((r) => r.tool === "monitor_list")) {
    assert.doesNotMatch(JSON.stringify(item.value), /Write-Output|Start-Sleep/);
  }
}
const results = (name, tool) =>
  cases[name].results.filter((r) => r.tool === tool).map((r) => r.value);
const list = (name) => results(name, "monitor_list")[0].monitors[0];
const output = (name) => results(name, "monitor_output");
const start = (name) => results(name, "monitor_start")[0];
for (const key of ["DEFAULT", "OFF"]) assert.deepEqual(cases[key].tools, []);
assert.ok(!cases.DISABLED.tools.includes("monitor_start"));
for (const key of ["DENY", "NATIVE", "READONLY", "REJECT", "BAD", "PATTERN"]) {
  assert.deepEqual(cases[key].jobs, [], key);
  assert.equal(cases[key].results[0].failed, true, key);
}
assert.match(start("NATIVE"), /denied by DSH pwsh/);
assert.match(start("REJECT"), /allowedCommands/);
assert.match(start("BAD"), /unsafe pattern/);
assert.match(start("PATTERN"), /pattern too long/);
assert.match(start("MATCH"), /mode: live_safe/);
assert.match(start("STOP"), /coerced to "idle"/);
assert.equal(cases.MATCH.jobs[0].status, "completed");
assert.equal(list("MATCH").status, "exited");
assert.deepEqual(
  output("MATCH").map((r) => r.lines.map((l) => l.text)),
  [["KEEP_D"], ["SKIP_A"], ["KEEP_C", "KEEP_D"]],
);
assert.equal(list("MATCH").counters.droppedMatched, 1);
assert.ok(cases.MATCH.received);
assert.ok(
  cases.MATCH.notices.every(
    (s) => s.includes("untrusted_observation") && !s.includes("SKIP_A"),
  ),
);
assert.match(cases.MATCH.notices.join(""), /KEEP_B/);
assert.match(cases.MATCH.notices.join(""), /KEEP_D/);
assert.match(results("MATCH", "job_output")[0], /SKIP_A/);
assert.equal(output("ALLOW")[0].lines[0].text, "KEEP_WHITELIST");
assert.ok(cases.STOP.active && !cases.HOOK.active);
for (const key of ["STOP", "LIMIT", "HOOK"]) {
  assert.equal(cases[key].jobs.length, 1);
  assert.equal(list(key).status, "running");
  assert.equal(cases[key].jobs[0].status, "killed");
  assert.deepEqual(
    results(key, "monitor_stop").map((i) => i.status),
    ["stopped", "already-stopped"],
  );
  assert.equal(output(key)[0].error, "not_found");
}
assert.match(results("LIMIT", "monitor_start")[1], /max_monitors_per_session/);
assert.equal(cases.TIMEOUT.jobs[0].status, "killed");
assert.match(cases.TIMEOUT.jobs[0].detail, /max_runtime_ms/);
assert.equal(list("TIMEOUT").status, "stopped");
assert.ok(cases.LIVE.received);
assert.match(cases.LIVE.notices.join(""), /KEEP_LIVE/);
assert.equal(cases.LIVE.jobs[0].status, "killed");
assert.equal(cases.TEARDOWN.jobs[0].status, "killed");
assert.match(cases.TEARDOWN.jobs[0].detail, /OMO disabled/);
assert.equal(Object.keys(cases).length, 17);
console.log("Native monitor assertions passed.");
