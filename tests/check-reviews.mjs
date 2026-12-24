import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { createHash } from "node:crypto";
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
      return { id: value.session_id, review: value.momusReview ?? null };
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
assert.equal(children.length, 9);
assert.equal(Object.keys(out).length, 10);
for (const c of children) {
  const item = out[c.key];
  assert.equal(c.parent, item.id);
  assert.equal(item.info.length, c.key === "OKAY" ? 2 : 1);
  const { id, review } = item.info[0];
  assert.equal(c.id, id);
  if (!["OKAY", "REJECT", "WINDOWS", "DUPLICATE"].includes(c.key)) {
    assert.equal(review, null, c.key);
    continue;
  }
  assert.equal(review.verdict, c.key === "REJECT" ? "reject" : "okay");
  assert.equal(review.planPath, ".omo/plans/qa.md");
  assert.equal(
    review.planHash,
    createHash("sha256").update("# Root plan").digest("hex"),
  );
  assert.ok(
    review.durationMs >= 0 && Number.isFinite(Date.parse(review.reviewedAt)),
  );
  assert.equal(
    review.reviewerOutput,
    "**[" + review.verdict.toUpperCase() + "]**\nQA_REVIEW_BODY",
  );
  assert.equal(review.model, "omo-fixture/" + c.model);
}
assert.deepEqual(out.OKAY.info[0], out.OKAY.info[1]);
assert.equal(out.OKAY.turns.length, 2);
assert.equal(out.FORGE.turns.length, 2);
assert.deepEqual(out.FORGE.instructionCounts, [1, 1, 1]);
console.log(
  "Verified scoped Momus reviews and Hephaestus instructions through a restart",
);
