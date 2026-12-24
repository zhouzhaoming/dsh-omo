// Reuse the DSH cancellation and resume cases in native-policies.ps1.
import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-policies-[a-f0-9]{8}$/);
const dir = join(home, "sessions"),
  rows = {};
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...events] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  if (!header.parentSession) continue;
  const records = [],
    pending = new Map(),
    turns = [];
  for (const { type, data, seq } of events) {
    if (type === "assistant/message")
      for (const b of data.message.content)
        if (b.type === "tool-call") {
          assert.ok(b.id && !pending.has(b.id));
          const r = { id: b.id, request: seq };
          records.push(r);
          pending.set(b.id, r);
        }
    if (type === "tool/call") {
      const r = pending.get(data.callId);
      assert.ok(r && !r.call && seq > r.request);
      r.call = seq;
    }
    if (type === "tool/result") {
      const m = data.message,
        r = pending.get(m.toolCallId);
      assert.ok(r && r.call && r.call < seq);
      r.result = seq;
      r.status = m.isError
        ? /aborted before dispatch/.test(m.content[0].text)
          ? "aborted"
          : "failed"
        : "completed";
      pending.delete(r.id);
    }
    if (type === "turn/end" || type === "step/end")
      assert.equal(pending.size, 0);
    if (type === "turn/end") turns.push(data.reason.kind);
  }
  assert.equal(pending.size, 0);
  rows[header.id] = { parent: header.parentSession, turns, records };
}
const all = Object.values(rows).flatMap((row) => row.records);
assert.equal(all.length, 22);
assert.equal(all.filter((r) => r.status === "aborted").length, 2);
assert.equal(all.filter((r) => r.status === "completed").length, 20);
assert.ok(
  Object.values(rows).some((r) => r.turns.join(",") === "aborted,completed"),
);
fs.writeFileSync(
  join(home, "pairs.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  "Verified 22 native DSH call/result pairs, including two interruptions and one resumed child",
);
