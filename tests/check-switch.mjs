import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import yaml from "js-yaml";
import { MAIN_ROLES, AUX_ROLES, CATEGORY_IDS } from "../src/config.ts";
import { Config } from "../src/host/schema.ts";

const patch = readFileSync(
  new URL("../review/release/omo-models.patch.yml", import.meta.url),
);
const [native, omo] = yaml.load(patch.toString());
const primary = { provider: "rt-openai", model: "gpt-6.2-sol-reverse" };
const child = {
  provider: "ylzrt",
  model: "GLM-5.3-Flash",
  reasoningEffort: "low",
};
const off = {
  provider: "ylzrt",
  model: "deepseek-v4-flash",
  reasoningEffort: "high",
};
assert.deepEqual(native, { id: "agent-default-model", config: off });
assert.equal(omo.id, "dsh-omo");
const parsed = Config(omo.config);
for (const id of [...MAIN_ROLES, ...AUX_ROLES])
  assert.deepEqual(
    parsed.roles.get()[id].model,
    MAIN_ROLES.includes(id) ? primary : child,
  );
for (const id of CATEGORY_IDS)
  assert.deepEqual(parsed.categories.get()[id].model, child);
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-keys-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const dom = JSON.parse(
  readFileSync(join(home, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const sessions = [];
for (const f of readdirSync(dir, { recursive: true }).filter(
  (f) => basename(f) === "session.v4.jsonl.zstd",
)) {
  const [h, ...ev] = zstdDecompressSync(readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(
    h.cwd,
    join(home, "work", "deepseek-harness", "default-workspace"),
  );
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  const requests = get("request/header").map(
    ({
      header: {
        config: { provider, model, reasoningEffort },
      },
    }) => ({
      provider,
      model,
      ...(reasoningEffort ? { reasoningEffort } : {}),
    }),
  );
  if (!requests.length) continue;
  const markers = JSON.stringify(get("agent/inbox/spliced")).match(
    /OMO_TEST_(ULW_PAIR|SWITCH_OFF|ULW_AGAIN)/g,
  );
  const turns = get("turn/end").map((t) => t.reason.kind);
  assert.deepEqual(turns, Array(h.parentSession ? 1 : 3).fill("completed"));
  const id = h.id;
  const parent = h.parentSession;
  const role = dom[id].role;
  if (parent) {
    assert.equal(h.delegationDepth, 1);
    assert.equal(dom[id].parent, parent);
    assert.deepEqual(requests, [child]);
  } else {
    assert.deepEqual(requests, [primary, off, primary]);
    assert.equal(role, "sisyphus");
    const goals = get("goal/change");
    const opened = goals.filter((g) => g.operation === "create");
    // A completed DSH goal still belongs to this session. Reopening OMO
    // must not overwrite its history or inject a second goal.
    assert.deepEqual(opened.map(g => g.goal.objective), ["ulw OMO_TEST_ULW_PAIR"]);
    for (const {goal} of opened)
      assert.equal(goals.filter(g => g.goal?.id === goal.id).at(-1).goal.phase, "complete");
  }
  sessions.push({ id, parent, role, markers, requests, turns });
}
const roots = sessions.filter((s) => !s.parent);
assert.equal(roots.length, 1);
assert.equal(sessions.length, 4);
assert.equal(new Set(sessions.map((s) => s.id)).size, 4);
const root = roots[0];
assert.deepEqual(root.markers, [
  "OMO_TEST_ULW_PAIR",
  "OMO_TEST_SWITCH_OFF",
  "OMO_TEST_ULW_AGAIN",
]);
for (const marker of [root.markers[0], root.markers[2]]) {
  const group = sessions.filter(
    (s) => s.parent === root.id && s.markers.includes(marker),
  );
  assert.deepEqual(group.map((s) => s.role).sort(),
    marker === root.markers[0] ? ["explore", "oracle"] : ["metis"]);
}
writeFileSync(
  join(home, "switch.json"),
  JSON.stringify(
    {
      transport: "DSH Web with loopback model fixture only",
      patchSha256: createHash("sha256").update(patch).digest("hex"),
      sessions,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Verified ON/OFF/ON, a preserved completed goal and 2/0/1 GLM children in one DSH root.",
);
