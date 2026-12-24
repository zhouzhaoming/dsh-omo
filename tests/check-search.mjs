import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";

const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-search-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const requests = readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
const exa = "mcp__exa__web_search_exa";
const checked = new Set();
for (const file of readdirSync(dir, { recursive: true }).filter((f) =>
  f.endsWith("session.v4.jsonl.zstd"),
)) {
  const [header, ...events] = zstdDecompressSync(readFileSync(join(dir, file)))
    .toString()
    .trim()
    .split("\n")
    .map(JSON.parse);
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const tag = JSON.stringify(get("user/message")).match(
    /OMO_TEST_(?:SEARCH|FIND)_[A-Z]+/,
  )[0];
  const id = tag.split("_").at(-1);
  const catalog = JSON.parse(
    readFileSync(join(home, "catalog-" + header.id + ".json")),
  );
  assert.deepEqual(catalog.servers, ["exa"], tag);
  assert.equal(catalog.global.length, 12);
  assert.ok(catalog.global.includes("frontend"));
  assert.deepEqual(catalog.scoped, id === "OFF" ? [] : catalog.global);
  assert.equal(catalog.status.kind, "success");
  assert.match(catalog.status.text, id === "OFF" ? /已关闭/ : /OMO 技能（12）/);
  if (header.parentSession) {
    assert.match(catalog.status.text, /MCP · exa/);
    assert.doesNotMatch(catalog.status.text, /MCP · playwright/);
  }
  assert.equal(get("turn/end").at(-1).reason.kind, "completed", tag);
  const calls = get("tool/call").map((t) => t.name);
  const results = get("tool/result").map((r) => r.message);
  const tools = requests
    .filter((r) => r.tag === tag && r.tools.length)
    .map((r) => r.tools);
  assert.ok(tools.length, tag);
  assert.ok(!tools.flat().some((t) => t.startsWith("mcp__websearch__")), tag);
  if (id === "OFF" || id === "DISABLED") {
    assert.ok(tools[0].includes("web_search"));
    assert.equal(tools[0].includes("omo_mcp"), id !== "OFF");
    if (id === "DISABLED") assert.ok(!tools.flat().includes(exa));
    checked.add(id);
  } else if (!header.parentSession) {
    assert.deepEqual(calls, ["subagent"], tag);
    assert.equal(results[0].isError, false);
  } else {
    assert.ok(tools[0].includes(exa), tag);
    assert.equal(
      tools[0].includes("web_search"),
      ["CUSTOM", "AUTH"].includes(id),
      tag,
    );
    assert.deepEqual(
      calls,
      id === "AUTH"
        ? ["web_search", exa]
        : [id === "CUSTOM" ? "web_search" : exa],
      tag,
    );
    if (id === "AUTH") {
      assert.match(JSON.stringify(results[0].content), /401/);
      assert.ok(!tools[1].includes("web_search"));
      assert.ok(tools[1].includes(exa));
    }
    if (id === "RATE") {
      assert.match(JSON.stringify(results[0].content), /429/);
      assert.ok(!tools[1].includes(exa) && !tools[1].includes("web_search"));
    } else {
      assert.ok(!results.at(-1).isError, tag);
      assert.match(
        JSON.stringify(results.at(-1).content),
        id === "CUSTOM" ? /example\.org/ : /OMO_MCP_OK/,
      );
    }
    checked.add(id);
  }
}
assert.deepEqual([...checked].sort(), [
  "AUTH",
  "CUSTOM",
  "DISABLED",
  "IMPLICIT",
  "OFF",
  "RATE",
]);
console.log(
  "Verified native skill catalog, existing Exa reuse, explicit search, 401 recovery, 429 suppression and OFF.",
);
