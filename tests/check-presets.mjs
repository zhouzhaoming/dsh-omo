import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-presets-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const result = {};
const skills = [
  "frontend",
  "git",
  "review-work",
  "remove-ai-slops",
  "init-deep",
  "debugging",
  "security-research",
  "security-review",
  "hyperplan",
  "visual-qa",
];
const cases = [
  "LSP",
  "CHILD",
  "KID",
  "DENY",
  "OFF",
  "BROWSER",
  "DEFAULT",
  "CLI",
  "DEV",
  "TEAM",
  "NOTEAM",
  "LIBRARY",
  "DISABLED",
];
for (const f of readdirSync(dir, { recursive: true }).filter((f) =>
  f.endsWith("session.v4.jsonl.zstd"),
)) {
  const [header, ...es] = zstdDecompressSync(readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split("\n")
    .map(JSON.parse);
  const get = (t) => es.filter((e) => e.type === t).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_PRESET_([A-Z]+)/,
  )[1];
  assert.ok(cases.includes(key) && !Object.hasOwn(result, key), key);
  assert.deepEqual(
    get("turn/end").map((t) => t.reason.kind),
    ["completed"],
  );
  const calls = get("tool/call").map((t) => t.name);
  const tools = get("request/header").map((h) =>
    h.header.tools.map((t) => t.name),
  );
  const messages = get("tool/result").map((t) => t.message);
  const out = messages.map((m) => m.content.map((p) => p.text).join("\n"));
  assert.equal(tools[0].includes("omo_mcp"), key !== "OFF", key);
  assert.ok(
    !tools[0].some(
      (t) => t.startsWith("mcp__lsp__") || t.startsWith("mcp__playwright__"),
    ),
  );
  assert.equal(messages.length, calls.length);
  assert.equal(
    messages.filter((m) => m.isError).length,
    ["DENY", "DISABLED", "NOTEAM"].includes(key) ? 1 : 0,
    key,
  );
  let loaded = [];
  switch (key) {
    case "KID":
    case "LSP":
      assert.equal(!!header.parentSession, key === "KID");
      assert.deepEqual(calls, [
        "omo_mcp",
        "mcp__lsp__goto_definition",
        "mcp__lsp__find_references",
        "mcp__lsp__diagnostics",
      ]);
      assert.match(out[1], /probe\.ts:1:/);
      assert.match(out[2], /probe\.ts:2:/);
      assert.match(out[3], /2322/);
      if (key === "KID") assert.ok(!tools[1].includes("mcp__lsp__rename"));
      break;
    case "CHILD":
      assert.deepEqual(calls, ["subagent"]);
      assert.ok(!tools.flat().some((t) => t.startsWith("mcp__lsp__")));
      break;
    case "DENY":
      assert.match(out[0], /permission denied/);
      break;
    case "DISABLED":
      assert.match(out[0], /已停用/);
      break;
    case "NOTEAM":
      assert.match(out[0], /unknown/);
      break;
    case "BROWSER":
      assert.deepEqual(calls, ["omo_mcp", "mcp__playwright__browser_navigate"]);
      assert.match(out[1], /Page Title: OMO browser check/);
      const snapshots = join(home, "work", ".playwright-mcp");
      if (!out[1].includes("OMO_NATIVE_BROWSER_READY"))
        assert.ok(
          readdirSync(snapshots).some(
            (f) =>
              f.endsWith(".yml") &&
              readFileSync(join(snapshots, f), "utf8").includes(
                "OMO_NATIVE_BROWSER_READY",
              ),
          ),
        );
      break;
    case "OFF":
      assert.deepEqual(calls, []);
      break;
    default:
      loaded =
        key === "LIBRARY"
          ? skills
          : [
              {
                TEAM: "team-mode",
                DEFAULT: "playwright",
                DEV: "dev-browser",
                CLI: "playwright-cli",
              }[key],
            ];
      assert.deepEqual(
        calls,
        loaded.map(() => "skill"),
      );
      for (const [i, k] of loaded.entries())
        assert.ok(out[i].includes('<skill_content name="' + k + '">'), k);
  }
  result[key] = { calls, loaded, checked: true };
}
assert.deepEqual(Object.keys(result).sort(), cases.sort());
writeFileSync(
  join(home, "presets.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  "13 sessions, scoped LSP, local Edge navigation and 14 skill templates verified",
);
