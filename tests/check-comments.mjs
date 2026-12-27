import assert from "node:assert/strict";
import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-comments-[a-f0-9]{8}$/);
const sessions = join(home, "sessions"),
  results = {};
const requests = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
for (const f of fs
  .readdirSync(sessions, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...ev] = zstdDecompressSync(fs.readFileSync(join(sessions, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  const users = get("user/message");
  const key = JSON.stringify(users).match(/OMO_TEST_COMMENTS_([A-Z]+)/)?.[1];
  assert.ok(key && !results[key] && !h.parentSession);
  const warnings = users.filter(
    (u) =>
      u.source?.kind === "dsh-omo" && u.source.summary === "OMO · 注释检查",
  );
  const custom = ["CUSTOM", "REPEAT"].includes(key);
  assert.equal(warnings.length, custom || key === "BUILTIN" ? 1 : 0, key);
  const content = warnings[0]?.content?.[0]?.text ?? "";
  if (key === "BUILTIN") assert.match(content, /COMMENT\/DOCSTRING DETECTED/);
  if (custom) assert.match(content, /^QA-CUSTOM <comments/);
  if (warnings.length)
    assert.ok(
      content.includes("// return a number") &&
        !content.includes("// second new line"),
    );
  const observed = requests.some(
    (r) => r.tag === "OMO_TEST_COMMENTS_" + key && r.comment_custom,
  );
  assert.equal(observed, custom);
  const tools = get("tool/call").map((c) => c.name);
  assert.deepEqual(
    tools,
    key === "REPEAT" ? ["read", "edit", "edit"] : ["read", "edit"],
  );
  const failed = get("tool/result").filter((r) => r.message.isError).length;
  assert.equal(failed, ["FAIL", "DENY"].includes(key) ? 1 : 0);
  assert.deepEqual(
    get("turn/end").map((e) => e.reason.kind),
    ["completed"],
  );
  results[key] = {
    id: h.id,
    tools,
    failed,
    warnings: warnings.length,
    custom: observed,
  };
}
assert.deepEqual(
  Object.keys(results).sort(),
  [
    "CUSTOM",
    "DEFAULT",
    "BUILTIN",
    "UNCHANGED",
    "REPEAT",
    "CLEAN",
    "FAIL",
    "OFF",
    "NOHOOK",
    "DISABLED",
    "DENY",
  ].sort(),
);
fs.writeFileSync(
  join(home, "comments.json"),
  JSON.stringify(results, null, 2) + "\n",
);
console.log("Verified 11 DSH edit scenarios including default off and enabled comment checks");
