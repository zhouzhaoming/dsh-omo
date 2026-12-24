import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-slash-[a-f0-9]{8}$/);
const lines = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const requests = lines(fs.readFileSync(join(home, "fixture.jsonl"), "utf8"));
const dir = join(home, "sessions"),
  rows = {},
  children = [];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...events] = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const key = JSON.stringify(users).match(/OMO_TEST_SLASH_([A-Z]+)/)?.[1];
  assert.ok(key);
  const turns = get("turn/end").map((t) => t.reason.kind);
  assert.ok(turns.length && turns.every((t) => t === "completed"), key);
  if (header.parentSession) {
    children.push({ id: header.id, parent: header.parentSession, key, turns });
    continue;
  }
  assert.ok(!rows[key]);
  const plain = users
    .filter((m) => m.source?.kind === "user")
    .map((m) => m.content[0].text);
  const instructions = users.filter(
    (m) => m.source?.kind === "skill-invocation",
  );
  const answers = get("tool/result");
  const models = get("request/header").map((r) => [
    r.header.config.model,
    r.header.config.reasoningEffort ?? null,
  ]);
  const req = requests.filter(
    (r) => r.tag === "OMO_TEST_SLASH_" + key && r.tools.length > 0,
  );
  assert.ok(req.length > 0);
  assert.equal(plain.length, key === "REOPEN" ? 2 : 1, key);
  if (key === "UNKNOWN")
    assert.equal(plain[0], "/qa-missing OMO_TEST_SLASH_UNKNOWN");
  if (key === "DUPLICATE") assert.equal(plain[0].split("/qa-slash").length, 3);
  if (key === "REOPEN") assert.equal(plain[0], plain[1]);
  rows[key] = {
    id: header.id,
    turns,
    models,
    injected: instructions.map((m) => m.source.name),
    nativeBody: JSON.stringify(instructions).includes("NATIVE_PRIORITY_OK"),
    reachedModel: req.some((r) => r.skill_body),
    delegated: req.some((r) => r.skill_routed),
    calls: get("tool/call").map((c) => {
      const result = answers.find((r) => r.message.toolCallId === c.callId);
      return {
        name: c.name,
        error: !!result.message.isError,
        excluded: JSON.stringify(result.message.content).includes("技能不可用"),
      };
    }),
  };
}
assert.equal(Object.keys(rows).length, 14);
assert.equal(children.length, 1);
assert.equal(children[0].key, "CHILD");
assert.equal(children[0].parent, rows.CHILD.id);
rows.CHILD.child = children[0];
for (const [key, row] of Object.entries(rows)) {
  const injected =
    {
      DIRECT: ["qa-slash"],
      DUPLICATE: ["qa-slash"],
      REOPEN: ["qa-slash", "qa-slash"],
      NATIVE: ["qa-real"],
    }[key] ?? [];
  assert.deepEqual(row.injected, injected, key);
  assert.equal(row.nativeBody, key === "NATIVE", key);
  assert.equal(row.delegated, key === "CHILD", key);
  assert.equal(
    row.reachedModel,
    ["DIRECT", "DUPLICATE", "REOPEN", "CHILD", "TOOL"].includes(key),
    key,
  );
  assert.ok(row.models.length, key);
  for (const m of row.models)
    assert.deepEqual(
      m,
      key === "DIRECT" ? ["omo-think", "high"] : ["omo-fixture", null],
      key,
    );
  if (key === "SKIPLOAD")
    assert.deepEqual(row.calls, [
      { name: "subagent", error: true, excluded: true },
    ]);
  else if (key === "TOOL")
    assert.deepEqual(row.calls, [
      { name: "skill", error: false, excluded: false },
    ]);
  else assert.deepEqual(row.calls, [], key);
}
fs.writeFileSync(
  join(home, "slash.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  "Verified 14 native DSH slash, exclusion, explicit tool and delegated skill scenarios",
);
