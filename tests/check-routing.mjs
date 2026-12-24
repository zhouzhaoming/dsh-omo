import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-routing-[a-f0-9]{8}$/);
const lines = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const dir = join(root, "sessions");
const cases = {},
  children = [];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const events = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  assert.equal(events[0].cwd, join(root, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const users = get("user/message");
  const record = {
    session: events[0].id,
    parent: events[0].parentSession,
    models: get("request/header").map((h) => h.header.config.model),
    efforts: get("request/header").map((h) => h.header.config.reasoningEffort),
    limits: get("request/header").map((h) => h.header.config.maxTokens),
    turns: get("turn/end").map((t) => t.reason.kind),
    stops: get("turn/end").flatMap((t) =>
      t.reason.reason ? [t.reason.reason] : [],
    ),
    errors: get("turn/end").flatMap((t) =>
      t.reason.error ? [t.reason.error.status] : [],
    ),
    notifications: users
      .filter(
        (u) =>
          u.source?.kind === "dsh-omo" &&
          u.content?.some((c) => c.text?.startsWith("Model fallback: ")),
      )
      .map((u) => u.source.summary),
    childCompleted: get("tool/result").some(
      (t) =>
        JSON.stringify(t.message.content).includes("completed") &&
        JSON.stringify(t.message.content).includes("OMO_SMOKE"),
    ),
  };
  if (record.parent) {
    children.push(record);
    continue;
  }
  const key = JSON.stringify(users).match(/OMO_TEST_CHAIN_([A-Z_]+)/)[1];
  assert.ok(!Object.hasOwn(cases, key));
  cases[key] = record;
}
for (const child of children) {
  const parent = Object.values(cases).find(
    (row) => row.session === child.parent,
  );
  assert.ok(parent);
  parent.child = child;
}
fs.writeFileSync(
  join(root, "routing.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
const fallback = ["omo-think", "gpt-5.5-omo-test"];
for (const key of ["MODEL", "SILENT", "MISSING", "DISABLED_PROVIDER", "WAIT"]) {
  const row = cases[key];
  assert.deepEqual(row.models, fallback, key);
  assert.deepEqual(row.efforts, ["low", "medium"], key);
  assert.equal(row.limits[1], 835, key);
  assert.deepEqual(
    row.turns,
    [key === "WAIT" ? "aborted" : "error", "completed"],
    key,
  );
  assert.equal(row.notifications.length, key === "SILENT" ? 0 : 1, key);
}
assert.deepEqual(cases.WAIT.stops, [
  { kind: "hook", reason: "OMO model stream timeout" },
]);
for (const key of ["DISABLED", "PRECEDENCE"]) {
  assert.deepEqual(cases[key].turns, ["error"], key);
  assert.deepEqual(cases[key].errors, [503]);
}
for (const key of ["WAIT_OFF", "WAIT_NO_ROUTE"]) {
  assert.deepEqual(cases[key].turns, ["completed"], key);
  assert.deepEqual(cases[key].models, ["omo-think"], key);
}
assert.equal(children.length, 2);
assert.deepEqual(cases.CHILD.child.models, fallback);
assert.deepEqual(cases.CHILD.child.stops, [
  { kind: "hook", reason: "OMO first prompt timeout" },
]);
assert.deepEqual(cases.CHILD.child.turns, ["aborted", "completed"]);
assert.deepEqual(cases.CHILD_OFF.child.turns, ["completed"]);
assert.deepEqual(cases.CHILD_OFF.child.models, ["omo-think"]);
assert.ok(cases.CHILD.childCompleted && cases.CHILD_OFF.childCompleted);
assert.deepEqual(cases.BUILTIN.models, ["omo-think", "gpt-5.6-sol"]);
assert.deepEqual(cases.BUILTIN.efforts, ["low", "medium"]);
assert.deepEqual(cases.BUILTIN.turns, ["error", "completed"]);
assert.equal(Object.keys(cases).length, 12);
console.log("12 primary and 2 child routing scenarios passed.");
