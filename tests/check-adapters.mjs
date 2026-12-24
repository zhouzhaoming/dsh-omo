import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-adapters-[a-f0-9]{8}$/);
const fixture = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const rows = {};
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...events] = zstdDecompressSync(
    fs.readFileSync(join(dir, file)),
  )
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  assert.ok(!header.parentSession);
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_ADAPTER_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !rows[key]);
  // A compacted replacement points back to the same call. It is not a new dispatch.
  const results = events
    .filter((e) => e.type === "tool/result" && e.surfaceOp === "append")
    .map((e) => e.data.message);
  const calls = get("tool/call");
  assert.deepEqual(
    results.map((m) => m.toolCallId),
    calls.map((c) => c.callId),
  );
  const text = results.map((m) => m.content.map((p) => p.text).join("\n"));
  const has = (part) => text.some((s) => s.includes(part));
  const todo = get("todo/write").map((x) => x.todos);
  const recorded = calls
    .filter((c) => c.name === "todo_write")
    .map((c) => JSON.parse(c.arguments).todos);
  assert.deepEqual(todo, recorded, key);
  const all = get("assistant/message")
    .flatMap((m) => (m.message ?? m).content ?? [])
    .filter((p) => p.type === "tool-call");
  for (const c of calls)
    assert.ok(
      all.some((b) => c.callId === b.id && b.arguments === c.arguments),
    );
  rows[key] = {
    session: header.id,
    end: get("turn/end").map((t) => t.reason.kind),
    tools: calls.map((c) => c.name),
    failed: results.map((m) => !!m.isError),
    ...(key.startsWith("WEB")
      ? {
          hops: fixture.filter((r) => r.redirect === key).map((r) => r.index),
          fetched: has("QA_WEB_DESTINATION") && has("untrusted data"),
          limit: has("maximum of 5 redirects"),
          cross: has("cross-origin redirect"),
          missing: has("without a Location header"),
        }
      : key.startsWith("TODO")
        ? {
            compacted: get("compaction/summary").length,
            todos: todo.map((items) => items.map((x) => x.content).join(",")),
            compactBeforeLast:
              events.findLast((e) => e.type === "todo/write")?.seq >
              events.find((e) => e.type === "compaction/end")?.seq,
          }
        : {
            restricted: has("OMO permission denied: doomLoop")
              ? "repeat"
              : has("OMO permission denied: externalDirectory")
                ? "external"
                : has("the user rejected tool")
                  ? "approval"
                  : null,
            inside: has("QA_FIXTURE_INTERNAL"),
            outside: has("QA_FIXTURE_EXTERNAL"),
          }),
  };
}
fs.writeFileSync(
  join(home, "adapters.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
assert.equal(Object.keys(rows).length, 21);
for (const [key, row] of Object.entries(rows))
  assert.deepEqual(row.end, ["completed"], key);
for (const [key, amount] of Object.entries({
  WEB: 5,
  WEBTEN: 10,
  WEBLIMIT: 6,
  WEBOFF: 6,
  WEBCROSS: 1,
  WEBMISSING: 1,
})) {
  const r = rows[key];
  const ok = key === "WEB" || key === "WEBTEN";
  assert.deepEqual(r.tools, ["web_fetch"]);
  assert.deepEqual(r.failed, [!ok]);
  assert.deepEqual(
    r.hops,
    Array.from({ length: amount + Number(ok) }, (_, i) => amount - i),
  );
  assert.equal(r.fetched, ok, key);
  assert.equal(r.limit, ["WEBLIMIT", "WEBOFF"].includes(key));
  assert.equal(r.cross, key === "WEBCROSS");
  assert.equal(r.missing, key === "WEBMISSING");
}
for (const k of ["LOOP", "LOOPASK", "LOOPALLOW", "LOOPOFF", "LOOPCHANGE"]) {
  const r = rows[k];
  assert.deepEqual(r.tools, Array(4).fill("glob"));
  assert.deepEqual(
    r.failed,
    [false, false, ...Array(2).fill(k === "LOOP" || k === "LOOPASK")],
    k,
  );
  assert.equal(
    r.restricted,
    k === "LOOP" ? "repeat" : k === "LOOPASK" ? "approval" : null,
  );
}
assert.ok(rows.INTERNAL.inside);
assert.ok(rows.EXTERNALALLOW.outside);
for (const k of ["EXTERNAL", "MOVE", "EXTERNALASK"]) {
  assert.deepEqual(rows[k].failed, [true]);
  assert.equal(
    rows[k].restricted,
    k === "EXTERNALASK" ? "approval" : "external",
  );
  assert.ok(!rows[k].outside);
}
assert.ok(
  !fs.existsSync(join(home, "move.txt")) &&
    fs.existsSync(join(home, "work", "inside.txt")),
);
const detail = "QA original detail",
  bootstrap = "Complete ALL implementation tasks";
for (const [key, list] of Object.entries({
  TODO: [detail, detail],
  TODOHOOK: [detail, bootstrap],
  TODOOFF: [detail, bootstrap],
  TODOCHANGE: [detail, "QA new detail", bootstrap],
  TODOEMPTY: [bootstrap],
})) {
  assert.equal(rows[key].compacted, 1, key);
  assert.equal(rows[key].compactBeforeLast, true, key);
  assert.deepEqual(rows[key].todos, list, key);
}
console.log(
  "Verified native DSH review policies, host redirects and post-compaction todos",
  Object.keys(rows).length,
);
