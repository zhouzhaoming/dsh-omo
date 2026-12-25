import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";

const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-analysis-[a-f0-9]{8}$/);
const lines = (bytes) => bytes.toString().trim().split(/\r?\n/).map(JSON.parse);
const requests = lines(readFileSync(join(home, "fixture.jsonl")));
const dir = join(home, "sessions");
const parents = new Map();
const children = new Map();
for (const file of readdirSync(dir, { recursive: true })) {
  if (basename(file) !== "session.v4.jsonl.zstd") continue;
  const [h, ...events] = lines(
    zstdDecompressSync(readFileSync(join(dir, file))),
  );
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const tag = JSON.stringify(users).match(
    /OMO_TEST_(?:ANALYSIS|READER|EXTRACT)_[A-Z]+/,
  )?.[0];
  assert.ok(tag);
  const key = tag.split("_").at(-1);
  const table = h.parentSession ? children : parents;
  assert.ok(!table.has(key), tag);
  assert.deepEqual(
    get("turn/end").map((e) => e.reason.kind),
    ["completed"],
    tag,
  );
  const toolCalls = get("tool/call");
  const calls = toolCalls.map((c) => c.name);
  const results = get("tool/result").map((r) => r.message);
  const modes = get("sandbox/mode").map((e) => e.mode);
  const req = requests.filter((r) => r.tag === tag && r.tools.length);
  assert.ok(req.length, tag);
  table.set(key, { h, users, calls, toolCalls, results, modes, req });
}

const cases = [
  "SCRIPT",
  "LIBRARIAN",
  "LIBDOC",
  "DOC",
  "CSV",
  "LOOKER",
  "VISUAL",
  "WORKBOOK",
  "ORACLE",
  "RESTRICTED",
  "BLOCK",
  "PDF",
];
assert.equal(parents.size, cases.length);
assert.equal(children.size, cases.length);
for (const key of cases) {
  const parent = parents.get(key);
  const { h, users, calls, results, modes, req } = children.get(key);
  assert.equal(h.parentSession, parent.h.id, key);
  assert.deepEqual(parent.modes, ["workspace-write"], key);
  assert.deepEqual(
    parent.results.map((r) => r.isError),
    [false],
    key,
  );
  const attached = ["VISUAL", "WORKBOOK"].includes(key);
  assert.deepEqual(parent.calls, [attached ? "look_at" : "subagent"], key);
  if (key === "LIBRARIAN" || key === "LIBDOC") {
    const args = JSON.parse(parent.toolCalls[0].arguments);
    assert.equal(args.subagent_type, "librarian");
    for (const name of ["web_fetch", "skill", "pwsh"])
      assert.ok(req[0].tools.includes(name), key + " missing " + name);
  }
  for (const { tools } of req) {
    for (const name of [
      "document_recalculate",
      "write",
      "edit",
      "apply_patch",
      "cua_run_code",
      "subagent",
      "look_at",
    ])
      assert.ok(!tools.includes(name), key + " unexpectedly exposed " + name);
  }
  if (attached) {
    assert.deepEqual(calls, []);
    assert.equal(
      users.flatMap((u) => u.content).filter((b) => b.type === "image").length,
      1,
    );
    assert.match(JSON.stringify(users), key === "VISUAL" ? /page 2/ : /Survey/);
    assert.equal(req[0].image_sizes.length, 1);
    continue;
  }
  const text = (i) => results[i].content.map((c) => c.text).join("");
  const errors = results.map((r) => r.isError);
  if (key === "SCRIPT" || key === "LIBRARIAN") {
    assert.equal(modes.at(-1), "read-only");
    assert.ok(req[0].tools.includes("pwsh"));
    assert.deepEqual(calls, Array(4).fill("pwsh"));
    assert.match(text(0), /ORIGINAL_EVIDENCE/);
    assert.match(text(1), /file access denied under read-only mode/);
    assert.deepEqual(errors.slice(2), [true, true]);
    assert.doesNotMatch(text(2) + text(3), /FORBIDDEN/);
    continue;
  }
  assert.equal(calls[0], "skill", key);
  assert.equal(errors[0], false, key);
  const visible = req.at(-1).tools;
  if (["ORACLE", "RESTRICTED", "BLOCK"].includes(key)) {
    assert.deepEqual(errors, [false, true], key);
    if (key === "RESTRICTED") assert.match(text(1), /externalDirectory/);
    else
      assert.ok(
        !visible.includes("document_convert") &&
          !visible.includes("document_render"),
        key,
      );
    if (key !== "BLOCK") assert.ok(!visible.includes("pwsh"), key);
    continue;
  }
  assert.ok(
    visible.includes("document_render") && visible.includes("document_convert"),
    key,
  );
  if (key === "DOC" || key === "LIBDOC" || key === "CSV") {
    assert.deepEqual(calls, ["skill", "document_convert", "read"]);
    assert.deepEqual(errors, [false, false, false]);
    if (key === "DOC") assert.equal(req[0].model, "omo-think");
    assert.match(
      text(2),
      key === "CSV" ? /SHEET_EVIDENCE_2026/ : /WORD_EVIDENCE_2026/,
    );
    assert.doesNotMatch(text(2), /OTHER_SHEET/);
  } else {
    assert.equal(calls[1], "document_render");
    assert.equal(
      results[1].content.filter((b) => b.type === "image").length,
      1,
    );
    assert.deepEqual(
      errors,
      key === "LOOKER" ? [false, false, true] : [false, false],
    );
    if (key === "LOOKER") assert.match(text(1), /Page 2/);
  }
}
console.log(
  `Verified ${cases.length} native DSH analysis cases with a local model fixture.`,
);
