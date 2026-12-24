import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-livepresets-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const summary = {};
for (const f of readdirSync(dir, { recursive: true }).filter((f) =>
  f.endsWith("session.v4.jsonl.zstd"),
)) {
  const es = zstdDecompressSync(readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split("\n")
    .map(JSON.parse);
  const get = (t) => es.filter((e) => e.type === t).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_PRESET_([A-Z]+)/,
  )[1];
  const calls = get("tool/call").map((t) => t.name);
  const names = {
    EXA: ["subagent"],
    SEARCH: ["mcp__websearch__web_search_exa"],
    DOCS: ["mcp__context7__resolve-library-id", "mcp__context7__query-docs"],
    GREP: ["mcp__grep_app__searchGitHub"],
  };
  assert.deepEqual(
    calls,
    ["EXA", "SEARCH"].includes(key) ? names[key] : ["omo_mcp", ...names[key]],
  );
  if (key === "SEARCH") {
    assert.ok(es[0].parentSession);
    const tools = get("request/header")[0].header.tools.map((t) => t.name);
    assert.ok(tools.includes(names.SEARCH[0]));
    assert.ok(!tools.includes("web_search"));
    assert.ok(tools.includes("skill"));
    assert.match(
      JSON.stringify(get("system/message")),
      /DSH bundled skills available.*frontend/,
    );
  }
  const messages = get("tool/result").map((r) => r.message);
  assert.equal(messages.length, calls.length);
  assert.ok(
    messages.every((m) => !m.isError),
    key,
  );
  const text = messages
    .at(-1)
    .content.map((p) => p.text)
    .join("\n");
  const expected = {
    EXA: /OMO_SMOKE/,
    SEARCH: /typescriptlang\.org/i,
    DOCS: /useState/i,
    GREP: /Repository: .+\s+Path: .+/,
  };
  assert.ok(expected[key].test(text), key);
  summary[key] = { calls, verified: true };
}
assert.deepEqual(Object.keys(summary).sort(), [
  "DOCS",
  "EXA",
  "GREP",
  "SEARCH",
]);
writeFileSync(
  join(home, "livepresets.json"),
  JSON.stringify(summary, null, 2) + "\n",
);
console.log("Exa, Context7 and grep.app real requests verified");
