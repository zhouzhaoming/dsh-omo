import assert from "node:assert/strict";
import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-modes-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const requests = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const roles = JSON.parse(
  fs.readFileSync(join(home, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const result = {};
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...ev] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  if (h.parentSession) {
    assert.equal(h.delegationDepth, 1);
    assert.equal(roles[h.id].parent, h.parentSession);
    assert.deepEqual(
      get("turn/end").map((t) => t.reason.kind),
      ["completed"],
    );
    continue;
  }
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_MODE_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !result[key]);
  const row = (result[key] = {
    id: h.id,
    role: roles[h.id].role,
    turns: get("turn/end").map((t) => t.reason.kind),
    children: Object.entries(roles)
      .filter(([, r]) => r.parent === h.id)
      .map(([id, r]) => ({ id, role: r.role })),
    errors: get("tool/result").filter((t) => t.message.isError).length,
  });
  assert.deepEqual(
    row.turns,
    key === "REOPEN" ? ["completed", "completed", "completed"] : ["completed"],
  );
  assert.equal(
    row.role,
    ["ENFORCE", "REOPEN", "OFF"].includes(key) ? "off" : "sisyphus",
  );
  assert.equal(row.errors, key === "PRIMARY" ? 1 : 0);
  const expected = {
    CHILD: ["atlas"],
    ALL: ["inspector"],
    READONLY: ["oracle"],
    ULW: ["explore", "metis"],
  };
  assert.deepEqual(row.children.map((c) => c.role).sort(), expected[key] ?? []);
}
assert.deepEqual(Object.keys(result).sort(), [
  "ALL",
  "CHILD",
  "ENFORCE",
  "OFF",
  "PRIMARY",
  "READONLY",
  "REOPEN",
  "ULW",
]);
for (const [key, stamp] of Object.entries({
  CHILD: "ATLAS",
  ALL: "CUSTOM",
  READONLY: "ORACLE",
})) {
  const [req] = requests.filter(
    (r) => r.tag === "OMO_TEST_MODEKID_" + key && r.role_mode.length,
  );
  assert.ok(req);
  assert.deepEqual(req.role_mode, ["QA_MODE_" + stamp]);
  assert.equal(req.tools.includes("write"), key !== "READONLY");
  assert.equal(req.tools.includes("subagent"), key !== "READONLY");
  assert.equal(req.model, key === "ALL" ? "omo-think" : "omo-fixture");
  if (key === "ALL") assert.equal(req.effort, "high");
  result[key].request = {
    stamp,
    model: req.model,
    effort: req.effort,
    write: req.tools.includes("write"),
    delegate: req.tools.includes("subagent"),
  };
}
assert.ok(
  requests.some((r) => r.tag === "OMO_TEST_MODE_PRIMARY" && r.result_rejected),
);
for (const tag of ["RETURN", "NEXT", "OFF", "ENFORCE"]) {
  const matching = requests.filter(
    (r) => r.tag === "OMO_TEST_MODE_" + tag && r.tools.length > 0,
  );
  assert.ok(matching.length);
  for (const r of matching) {
    assert.equal(r.omo_env, 0, tag);
    assert.equal(r.omo, false, tag);
    assert.equal(r.tools.includes("background_output"), false);
    assert.equal(r.mode_retired, ["NEXT", "RETURN"].includes(tag) ? 1 : 0);
  }
  result[tag === "RETURN" || tag === "NEXT" ? "REOPEN" : tag][
    tag + "Retirements"
  ] = matching[0].mode_retired;
}
fs.writeFileSync(
  join(home, "modes.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  "Verified native role visibility, delegation, permissions, ULW fallback and cold resume",
);
