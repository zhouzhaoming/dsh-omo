import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-reviews-[a-f0-9]{8}$/);
const rows = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const out = {},
  children = [];
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...ev] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  const tag = JSON.stringify(get("user/message")).match(
    /OMO_TEST_(?:REVIEW|CRITIC)_[A-Z]+/,
  )?.[0];
  assert.ok(tag);
  const key = tag.split("_").at(-1);
  const turns = get("turn/end").map((e) => e.reason.kind);
  assert.ok(turns.length && turns.every((x) => x === "completed"));
  if (header.parentSession) {
    const request = JSON.stringify(get("user/message"));
    assert.match(request, /# Native draft/);
    if (key !== "OTHER")
      assert.match(
        JSON.stringify(get("system/message")),
        /Review the draft supplied in this conversation/,
      );
    children.push({
      key,
      parent: header.parentSession,
      id: header.id,
      model: get("request/header")[0].header.config.model,
    });
    continue;
  }
  const info = get("tool/call")
    .filter((c) => c.name === "session_info")
    .map((c) => {
      const result = get("tool/result").find(
        (e) => e.message.toolCallId === c.callId,
      )?.message;
      assert.ok(result && !result.isError);
      const value = JSON.parse(result.content[0].text);
      assert.equal(value.parent, header.id);
      assert.equal(value.session_id, JSON.parse(c.arguments).session_id);
      assert.ok(!Object.hasOwn(value, "momusReview"));
      return { id: value.session_id };
    });
  out[key] = { id: header.id, turns, info };
}
out.FORGE.instructionCounts = rows
  .filter(
    (q) =>
      q.omo &&
      ["OMO_TEST_REVIEW_FORGE", "OMO_TEST_FOLLOW_FORGE"].includes(q.tag),
  )
  .map((x) => x.root_instructions);
fs.writeFileSync(
  join(home, "reviews.json"),
  JSON.stringify({ data: out, children }, null, 2) + "\n",
);
assert.equal(children.length, 4);
assert.equal(Object.keys(out).length, 5);
for (const c of children) {
  const item = out[c.key];
  assert.equal(c.parent, item.id);
  assert.equal(item.info.length, c.key === "OKAY" ? 2 : 1);
  assert.equal(c.id, item.info[0].id);
  if (c.key !== "OTHER") assert.equal(c.model, "omo-think");
}
assert.deepEqual(out.OKAY.info[0], out.OKAY.info[1]);
assert.equal(out.OKAY.turns.length, 2);
assert.equal(out.FORGE.turns.length, 2);
assert.deepEqual(out.FORGE.instructionCounts, [1, 1, 1]);
console.log(
  "Verified inline Momus review, native child linkage and workspace instructions after restart",
);
