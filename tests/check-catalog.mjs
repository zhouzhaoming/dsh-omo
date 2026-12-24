import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-catalog-[a-f0-9]{8}$/);
const dir = join(root, "sessions"),
  cases = {},
  children = [];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const events = zstdDecompressSync(fs.readFileSync(join(dir, file)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(events[0].cwd, join(root, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const row = {
    session: events[0].id,
    parent: events[0].parentSession,
    requests: get("request/header").map((h) => [
      h.header.config.provider,
      h.header.config.model,
      h.header.config.reasoningEffort ?? null,
    ]),
    turns: get("turn/end").map((t) => t.reason.kind),
  };
  if (row.parent) {
    children.push(row);
    continue;
  }
  const name = JSON.stringify(get("user/message")).match(
    /OMO_TEST_CATALOG_([A-Z]+)/,
  )[1];
  cases[name] = row;
}
for (const child of children) {
  const parent = Object.values(cases).find(
    (row) => row.session === child.parent,
  );
  assert.ok(parent);
  parent.child = child;
}
fs.writeFileSync(
  join(root, "catalog.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(children.length, 5);
for (const [name, expected] of Object.entries({
  LEVEL: ["openai", "gpt-5.6-sol", "xhigh"],
  BASIC: ["openai", "gpt-5.6-sol", null],
  EXPLICIT: ["omo-fixture", "omo-think", "high"],
  QUICK: ["openai", "gpt-6-luna-fast", "low"],
  FILTER: ["omo-fixture", "omo-fixture", null],
})) {
  const row = cases[name];
  assert.deepEqual(row.turns, ["completed"], name);
  assert.deepEqual(row.child.turns, ["completed"], name);
  assert.deepEqual(row.child.requests, [expected], name);
  assert.ok(
    row.requests.every(
      ([provider, model]) =>
        provider === "omo-fixture" && model === "omo-fixture",
    ),
    name,
  );
}
console.log("Verified 5 DSH parent and 5 child catalog routes.");
