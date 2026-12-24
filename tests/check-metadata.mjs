import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-metadata-[a-f0-9]{8}$/);
const fixture = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const dir = join(home, "sessions"),
  rows = {},
  children = [];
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
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const turns = get("turn/end").map((e) => e.reason.kind);
  if (header.parentSession) {
    children.push({ id: header.id, parent: header.parentSession, turns });
    continue;
  }
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_META_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !rows[key]);
  const results = get("tool/result");
  const calls = get("tool/call").map((c) => {
    const r = results.find((r) => r.message.toolCallId === c.callId);
    const body = r.message.content.map((b) => b.text).join("");
    const args = JSON.parse(c.arguments);
    return {
      name: c.name,
      id: c.callId,
      meta: r.meta,
      error: r.message.isError,
      spoof: body.includes("forged"),
      target: args.session_id ?? args.task_id,
    };
  });
  assert.equal(results.length, calls.length);
  rows[key] = { id: header.id, turns, calls };
}
assert.equal(children.length, 2);
assert.equal(Object.keys(rows).length, 3);
for (const key of ["SYNC", "BG"]) {
  const bg = key === "BG",
    row = rows[key];
  const child = children.find((c) => c.parent === row.id);
  assert.ok(child, key);
  row.child = child;
  assert.deepEqual(child.turns, ["completed", "completed"]);
  assert.deepEqual(
    row.calls.map((c) => c.name),
    bg
      ? ["subagent", "background_output", "subagent", "background_output"]
      : ["subagent", "subagent"],
  );
  assert.ok(row.calls.some((c) => c.spoof));
  assert.equal(new Set(row.calls.map((c) => c.id)).size, row.calls.length);
  for (const [i, call] of row.calls.entries()) {
    assert.equal(call.error, false, key);
    if (i !== 0) assert.equal(call.target, child.id);
    const meta = call.meta;
    assert.equal(meta.agent, bg ? "sisyphus-junior" : "oracle");
    assert.equal(meta.category, bg ? "quick" : undefined);
    assert.equal(meta.taskId, child.id);
    assert.equal(meta.sessionId, child.id);
    assert.equal(meta.backgroundTaskId, bg ? child.id : undefined);
    if (call.name === "subagent") {
      assert.equal(meta.kind, "activation");
      assert.match(meta.name, new RegExp("^" + meta.agent + "-"));
    }
  }
}
assert.equal(rows.FORBIDDEN.calls.length, 1);
assert.equal(rows.FORBIDDEN.calls[0].error, true);
assert.equal(rows.FORBIDDEN.calls[0].meta, undefined);
fs.writeFileSync(
  join(home, "metadata.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  "Verified persisted DSH activation, category, background and resume links by tool call ID",
  children.length,
);
