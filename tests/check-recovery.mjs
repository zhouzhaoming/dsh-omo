// Only truncate brand new synthetic glob sessions in a dedicated test home.
import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { zstdCompressSync, zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const home = fs.realpathSync(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-recovery-[0-9a-f]{8}$/);
assert.equal(home, join(fs.realpathSync(tmpdir()), basename(home)));
const mode = process.argv[3],
  sessions = join(home, "sessions");
const rows = {};
for (const sub of fs
  .readdirSync(sessions, { recursive: true })
  .filter((p) => basename(p) === "session.v4.jsonl.zstd")) {
  const path = resolve(sessions, sub);
  assert.equal(fs.realpathSync(path), path);
  const raw = fs.readFileSync(path),
    lines = zstdDecompressSync(raw).toString().trim().split(/\r?\n/),
    ev = lines.map(JSON.parse);
  const header = ev[0],
    get = (type) => ev.filter((e) => e.type === type);
  assert.equal(header.cwd, join(home, "work"));
  assert.ok(!header.parentSession);
  const tag = JSON.stringify(get("user/message")).match(
    /QA_REPAIR_(BEFORE|AFTER|BALANCED)/,
  )?.[1];
  assert.ok(tag && !rows[tag]);
  const turn = get("turn/end").map((e) => e.data.reason.kind);
  const calls = get("tool/call"),
    results = get("tool/result");
  const first = get("assistant/message").find((m) =>
    m.data.message.content.some((b) => b.type === "tool-call"),
  );
  const tool = first.data.message.content.find((b) => b.type === "tool-call");
  assert.equal(tool.name, "glob");
  if (mode === "prepare") {
    assert.equal(calls.length, 1);
    assert.equal(results.length, 1);
    assert.equal(calls[0].data.callId, tool.id);
    assert.equal(results[0].data.message.toolCallId, tool.id);
    assert.deepEqual(turn, ["completed"]);
    if (tag !== "BALANCED") {
      const last = tag === "BEFORE" ? first : calls[0];
      // DSH stores the header as a dedicated frame, then commits event frames.
      const prefix = Buffer.concat(
        lines
          .slice(0, ev.indexOf(last) + 1)
          .map((line) => zstdCompressSync(Buffer.from(line + "\n"))),
      );
      fs.writeFileSync(join(home, tag + ".original.zstd"), raw, { flag: "wx" });
      fs.writeFileSync(path, prefix);
    }
    console.log(header.id);
  } else {
    assert.equal(mode, "verify");
    assert.equal(results.length, 1);
    const m = results[0].data.message;
    assert.equal(m.toolCallId, tool.id);
    assert.equal(calls.length, tag === "BEFORE" ? 0 : 1);
    assert.equal(m.isError, tag !== "BALANCED");
    assert.deepEqual(turn, [
      tag === "BALANCED" ? "completed" : "interrupted",
      "completed",
    ]);
    const msg = m.content.map((c) => c.text).join(" ");
    if (tag === "BEFORE") assert.match(msg, /interrupted before/);
    if (tag === "AFTER") assert.match(msg, /outcome is unknown/);
    assert.ok(results[0].seq < get("turn/end")[0].seq);
  }
  rows[tag] = {
    session: header.id,
    callId: tool.id,
    results: results.length,
    started: calls.length,
    turn,
    error: results[0].data.message.isError,
    matched: results[0].data.message.toolCallId === tool.id,
  };
}
assert.equal(Object.keys(rows).length, 3);
if (mode === "verify") {
  fs.writeFileSync(
    join(home, "recovery.json"),
    JSON.stringify(rows, null, 2) + "\n",
  );
  console.log(
    "Verified native DSH repair before dispatch, after dispatch and balanced resume",
  );
}
