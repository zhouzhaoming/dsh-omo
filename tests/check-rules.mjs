import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-rules-[a-f0-9]{8}$/);
const fixture = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const dir = join(home, "sessions"),
  rows = {};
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
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_RULES_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !rows[key]);
  const marker = "OMO_TEST_RULES_" + key;
  const requests = fixture.filter((r) => r.tag === marker && r.tools.length);
  const notices = get("user/message")
    .filter(
      (m) =>
        m.source?.kind === "dsh-omo" && m.source.summary === "OMO · 项目规则",
    )
    .map((m) => m.content[0].text);
  const tokens = notices.map((n) => n.match(/QA_RULE_[A-Z]+/)?.[0]);
  assert.ok(
    notices.every((n) =>
      /^\[Rule: [^\n]+\]\n\[Match: [^\n]+\]\nQA_RULE_[A-Z]+$/.test(n),
    ),
  );
  assert.ok(
    get("tool/result").every((r) => !r.message.isError),
    key,
  );
  assert.equal(get("tool/result").length, get("tool/call").length);
  assert.ok(requests.length > 1);
  assert.deepEqual(requests[0].project_rules, []);
  assert.deepEqual(tokens, requests.at(-1).project_rules);
  const reopen =
    key === "MATCH"
      ? fixture
          .filter((r) => r.tag === "OMO_TEST_RULES_REOPEN" && r.tools.length)
          .map((r) => r.project_rules)
      : [];
  rows[key] = {
    session: header.id,
    turns: get("turn/end").map((t) => t.reason.kind),
    calls: get("tool/call").map((c) => c.name),
    notices,
    tokens,
    reopen,
  };
}
const all = ["SUB", "COPILOT", "SOURCE", "COMMON", "TYPED"];
const expected = {
  MATCH: all,
  EXCLUDE: ["SUB", "COPILOT", "COMMON", "TYPED"],
  PLAIN: ["SUB", "COPILOT", "COMMON"],
  NESTED: ["INNER"],
  WRITE: ["COMMON", "TYPED", "COPILOT"],
  PATCH: all,
  DENY: [],
  HOOK: [],
  OFF: [],
};
assert.equal(Object.keys(rows).length, Object.keys(expected).length);
for (const [key, values] of Object.entries(expected)) {
  assert.deepEqual(
    rows[key].tokens,
    values.map((v) => "QA_RULE_" + v),
    key,
  );
  assert.deepEqual(
    rows[key].turns,
    key === "MATCH" ? ["completed", "completed"] : ["completed"],
  );
}
assert.deepEqual(rows.MATCH.reopen, [rows.MATCH.tokens, rows.MATCH.tokens]);
assert.deepEqual(rows.MATCH.calls, ["read", "edit", "read"]);
assert.deepEqual(rows.PATCH.calls, ["apply_patch"]);
assert.deepEqual(rows.WRITE.calls, ["write"]);
assert.deepEqual(rows.DENY.calls, ["write"]);
fs.writeFileSync(
  join(home, "rules.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  "Verified scoped project rules, host events, rule patterns, deduplication after restart and native permission controls",
  Object.keys(rows).length,
);
