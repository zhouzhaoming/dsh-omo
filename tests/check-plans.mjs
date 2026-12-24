import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-plans-[a-f0-9]{8}$/);
const dir = join(root, "sessions"),
  cases = {};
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
  const users = get("user/message");
  const name = JSON.stringify(users).match(/OMO_TEST_FORMAT_([A-Z]+)/)[1];
  const text = fs
    .readFileSync(join(root, "work/.omo/plans", name + ".md"), "utf8")
    .replaceAll("\r\n", "\n");
  const notices = users
    .filter((u) => u.source?.kind === "dsh-omo")
    .map((u) => u.content.map((b) => b.text).join(""))
    .filter((s) => s.includes("plan-format-warning"));
  cases[name] = {
    session: events[0].id,
    tools: get("tool/call").map((c) => c.name),
    text,
    notices,
    turns: get("turn/end").map((t) => t.reason.kind),
  };
}
fs.writeFileSync(
  join(root, "plans.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 6);
for (const [name, row] of Object.entries(cases)) {
  const normalized = ["ALLOW", "EDIT"].includes(name);
  const value = normalized ? "Medium" : name === "BAND" ? "Short" : "12 hours";
  assert.equal(
    row.text,
    "# Work plan\n" +
      ("**Effort:** " + value + "\n").repeat(name === "DUPLICATE" ? 2 : 1),
    name,
  );
  assert.equal(
    row.notices.length,
    ["BAND", "DISABLED"].includes(name) ? 0 : 1,
    name,
  );
  assert.equal(
    row.notices.join("").includes("DSH normalized"),
    normalized,
    name,
  );
  assert.deepEqual(row.turns, ["completed"]);
}
assert.deepEqual(cases.EDIT.tools, ["write", "edit"]);
console.log("Verified 6 DSH plan format scenarios.");
