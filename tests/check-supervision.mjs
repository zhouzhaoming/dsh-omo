import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-supervision-[a-f0-9]{8}$/);
const data = {},
  children = {};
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
  const users = get("user/message").flatMap((u) =>
    u.content.map((x) => x.text ?? ""),
  );
  const key = users
    .join(" ")
    .match(/OMO_TEST_(?:SUPERVISE|STAGNANT)_([A-Z]+)/)?.[1];
  assert.ok(key);
  const record = {
    session: header.id,
    parent: header.parentSession,
    turns: get("turn/end").map((x) => x.reason.kind),
  };
  if (header.parentSession) {
    assert.ok(!children[key]);
    children[key] = {
      ...record,
      models: get("request/header").map((x) => x.header.config.model),
    };
    continue;
  }
  const results = get("tool/result");
  assert.equal(results.length, 1);
  const out = results[0].message.content.map((x) => x.text).join("");
  const warnings = users.filter((x) =>
    x.includes("Unstable background agent appears idle"),
  );
  for (const text of warnings) {
    assert.ok(
      text.includes("No automatic action was taken") &&
        !text.includes("include_thinking"),
    );
    assert.ok(
      text.includes("background_output") && text.includes("background_cancel"),
    );
  }
  assert.ok(!data[key]);
  data[key] = {
    ...record,
    notices: warnings.map((w) => w.match(/Task ID: (\S+)/)?.[1]),
    supervised: out.includes("SUPERVISED TASK COMPLETED SUCCESSFULLY"),
    deadline: out.includes("Timed out waiting for OMO subagent after 60000ms"),
    error: !!results[0].message.isError,
    returnedResult: out.includes("OMO_SMOKE"),
    deliveries: users.filter((u) => u.startsWith("Background subagent "))
      .length,
  };
}
fs.writeFileSync(
  join(home, "supervision.json"),
  JSON.stringify({ data, children }, null, 2) + "\n",
);
assert.equal(Object.keys(data).length, 8);
assert.equal(Object.keys(children).length, 8);
for (const key of [
  "ON",
  "AUTO",
  "HOOK",
  "DEFAULT",
  "FALSE",
  "SYNC",
  "PLAIN",
  "DEADLINE",
]) {
  const row = data[key],
    child = children[key];
  assert.equal(child.parent, row.session);
  assert.deepEqual(
    child.models,
    [["AUTO", "FALSE"].includes(key) ? "gemini-local-fixture" : "omo-think"],
    key,
  );
  assert.deepEqual(
    row.notices,
    ["ON", "AUTO"].includes(key) ? [child.session] : [],
    key,
  );
  assert.equal(row.supervised, key === "SYNC", key);
  assert.equal(row.deadline, key === "DEADLINE", key);
  assert.equal(row.error, key === "DEADLINE", key);
  assert.equal(row.returnedResult, ["SYNC", "PLAIN"].includes(key), key);
  assert.equal(
    row.deliveries,
    ["SYNC", "PLAIN", "DEADLINE"].includes(key) ? 0 : 1,
    key,
  );
  assert.ok(row.turns.every((t) => t === "completed") && row.turns.length, key);
  assert.deepEqual(
    child.turns,
    [key === "DEADLINE" ? "aborted" : "completed"],
    key,
  );
}
console.log(
  "Verified supervision guards, parent delivery and native child timeout",
);
