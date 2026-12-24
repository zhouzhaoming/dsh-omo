import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-visual-[a-f0-9]{8}$/);
const records = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const requests = records(fs.readFileSync(join(home, "fixture.jsonl"), "utf8"));
const dir = join(home, "sessions"),
  data = {},
  children = {};
const expected = {
  FILE: 1,
  INLINE: 1,
  MULTI: 4,
  JSON: 0,
  MIXED: 2,
  PDF: 1,
  CHILDFAIL: 1,
};
const denied = ["DENY", "DENYREAD", "DENYTASK", "DENYPDF", "DENYJSON"];
const hidden = ["NOCHILD", "NOTOOL", "OFF"];
const invalid = [
  "BROKEN",
  "MISSING",
  "INLINEBAD",
  "REMOTE",
  "AMBIGUOUS",
  "TEXTMODEL",
  "PDFNONE",
  "INVALID",
  "LIMIT",
];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...events] = records(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const key = JSON.stringify(users).match(
    /OMO_TEST_(?:VISUAL|EXTRACT)_([A-Z]+)/,
  )?.[1];
  assert.ok(key);
  const turns = get("turn/end").map((t) => t.reason.kind);
  if (h.parentSession) {
    assert.ok(!children[key] && Object.hasOwn(expected, key));
    assert.deepEqual(turns, [key === "CHILDFAIL" ? "error" : "completed"], key);
    const count = expected[key],
      ref = users.flatMap((u) => u.content).filter((p) => p.type === "image");
    assert.equal(ref.length, count, key);
    for (const img of ref)
      assert.ok(img.attachment.attachmentId && img.attachment.bytes > 0);
    const req = requests.filter(
      (r) => r.tag === "OMO_TEST_EXTRACT_" + key && r.tools.length,
    );
    assert.ok(req.length, key);
    const dimensions =
      key === "MULTI"
        ? [
            [1, 1],
            [2, 1],
            [1, 2],
            [3, 2],
          ]
        : Array.from({ length: count }, () =>
            key === "PDF" ? [360, 180] : [1, 1],
          );
    for (const r of req) {
      assert.ok(r.visual_role && r.visual_prompt, key);
      assert.equal(r.visual_json, key === "JSON" || key === "MIXED");
      assert.equal(r.model, "omo-fixture");
      assert.deepEqual(r.image_sizes, dimensions);
      assert.ok(
        !r.tools.includes("look_at") &&
          !r.tools.includes("subagent") &&
          !r.tools.includes("write"),
      );
    }
    assert.equal(get("tool/call").length, 0);
    children[key] = {
      parent: h.parentSession,
      id: h.id,
      turns,
      dimensions,
      json: req[0].visual_json,
      role: req[0].visual_role,
      prompt: req[0].visual_prompt,
    };
    continue;
  }
  assert.ok(!data[key]);
  assert.deepEqual(turns, ["completed"]);
  const req = requests.filter(
    (r) => r.tag === "OMO_TEST_VISUAL_" + key && r.tools.length,
  );
  assert.ok(req.length > 0);
  const exposed = !hidden.includes(key);
  for (const r of req) assert.equal(r.tools.includes("look_at"), exposed, key);
  const calls = get("tool/call");
  const names = calls.map((c) => c.name);
  const pdf = ["PDF", "DENYPDF"].includes(key);
  assert.deepEqual(
    names,
    pdf ? ["skill", "look_at"] : exposed ? ["look_at"] : [],
    key,
  );
  const row = (data[key] = { id: h.id, turns, exposed, names });
  if (!exposed) continue;
  const results = get("tool/result");
  if (pdf) assert.equal(results[0].message.isError, false);
  const result = results.find(
    (r) => r.message.toolCallId === calls.at(-1).callId,
  );
  row.failed = !!result.message.isError;
  const text = result.message.content[0].text;
  assert.equal(
    row.failed,
    !Object.hasOwn(expected, key) || key === "CHILDFAIL",
    key,
  );
  if (!row.failed) {
    const { agent, sessionId, taskId } = result.meta;
    assert.equal(agent, "multimodal-looker");
    assert.ok(sessionId && sessionId === taskId);
    assert.equal(text, "OMO_SMOKE");
    row.delegate = sessionId;
  } else {
    assert.ok(text.length);
    const match = {
      REMOTE: /Remote URLs/,
      AMBIGUOUS: /not both/,
      DENY: /externalDirectory/,
      DENYREAD: /permission denied: read_image/,
      DENYJSON: /permission denied: read/,
      DENYTASK: /permission denied: subagent/,
      PDFNONE: /document_render/,
      DENYPDF: /document_render/,
      TEXTMODEL: /支持图片输入/,
      LIMIT: /限制/,
      CHILDFAIL: /Multimodal-Looker: error/,
    }[key];
    if (match) assert.match(text, match, key);
  }
}
assert.deepEqual(
  Object.keys(data).sort(),
  [...Object.keys(expected), ...hidden, ...invalid, ...denied].sort(),
);
assert.deepEqual(Object.keys(children).sort(), Object.keys(expected).sort());
for (const [key, c] of Object.entries(children)) {
  assert.equal(c.parent, data[key].id);
  if (key !== "CHILDFAIL") assert.equal(data[key].delegate, c.id);
}
fs.writeFileSync(
  join(home, "visual.json"),
  JSON.stringify({ data, children }, null, 2) + "\n",
);
console.log(
  "Verified DSH image and PDF attachments, mixed input, fixed visual delegation, native tool restrictions and failures",
);
