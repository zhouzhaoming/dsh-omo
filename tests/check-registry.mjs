import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-registry-[a-f0-9]{8}$/);
const rows = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const out = {},
  ulw = new Map();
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
  if (header.parentSession) {
    const role = JSON.stringify(get("user/message")).match(
      /ULW read-only assignment: (explore|oracle)/,
    )?.[1];
    assert.ok(role);
    assert.equal(get("turn/end").at(-1).reason.kind, "completed");
    const roles = ulw.get(header.parentSession) ?? [];
    roles.push(role);
    ulw.set(header.parentSession, roles);
    continue;
  }
  const tag = JSON.stringify(get("user/message")).match(
    /OMO_TEST_REGISTRY_[A-Z]+/,
  )?.[0];
  assert.ok(tag);
  const key = tag.split("_").at(-1);
  const req = rows.filter(
    (r) => r.tag === tag && r.tools.includes("todo_write"),
  );
  assert.ok(req.length > 0);
  for (const row of req) {
    assert.equal(row.omo, key !== "OFF");
    assert.ok(
      ["read", "glob", "grep", "todo_write"].every((name) =>
        row.tools.includes(name),
      ),
    );
    assert.equal(new Set(row.tools).size, row.tools.length);
  }
  const tools = req[0].tools;
  const goals = tools
    .filter((n) => ["get_goal", "create_goal", "update_goal"].includes(n))
    .sort();
  const plugin = tools
    .filter((n) =>
      /^(?:background_|monitor_|session_|look_at$|subagent$|omo_mcp$)/.test(n),
    )
    .sort();
  assert.ok(!out[key]);
  if (key === "NATIVE") {
    const results = get("tool/result").map((item) => item.message);
    assert.equal(results[1].isError, true);
    assert.match(results[1].content[0].text, /ULW 需要至少两个不同的子会话/);
    assert.equal(results.at(-1).isError, false);
  }
  out[key] = {
    session: header.id,
    goals,
    plugin,
    goalChanges: get("goal/change").map((e) => e.goal.phase),
    calls: get("tool/call").map((c) => c.name),
    fork: tools.includes("subagent_fork"),
    turns: get("turn/end").map((e) => e.reason.kind),
  };
}
fs.writeFileSync(
  join(home, "registry.json"),
  JSON.stringify(out, null, 2) + "\n",
);
assert.equal(Object.keys(out).length, 9);
for (const [k, r] of Object.entries(out)) {
  assert.deepEqual(
    r.goals,
    k === "GOAL" ? [] : ["create_goal", "get_goal", "update_goal"],
    k,
  );
  assert.deepEqual(r.turns, ["completed"], k);
  assert.equal(r.fork, k === "OFF", k);
  assert.deepEqual(
    r.calls,
    k === "NATIVE" ? ["get_goal", "update_goal", "get_goal", "update_goal"] : [],
    k,
  );
  if (k === "NATIVE") assert.equal(r.goalChanges.at(-1), "complete");
  else assert.deepEqual(r.goalChanges, [], k);
}
assert.equal(ulw.size, 3);
for (const key of ["NATIVE", "HOOK", "GOAL"])
  assert.deepEqual(
    ulw.get(out[key].session)?.sort(),
    ["explore", "oracle"],
    key,
  );
assert.deepEqual(out.NATIVE.plugin, ["look_at", "omo_mcp", "subagent"]);
assert.deepEqual(out.OFF.plugin, ["subagent"]);
assert.deepEqual(out.ONE.plugin, ["subagent"]);
assert.deepEqual(out.FILTER.plugin, ["session_info"]);
assert.deepEqual(out.LIMITED.plugin, [
  "monitor_list",
  "monitor_output",
  "monitor_start",
  "monitor_stop",
]);
assert.deepEqual(out.THREE.plugin, [
  "background_cancel",
  "background_output",
  "subagent",
]);
assert.deepEqual(out.FULL.plugin, [
  "background_cancel",
  "background_output",
  "look_at",
  "session_info",
  "session_list",
  "session_read",
  "session_search",
  "subagent",
]);
console.log(
  "Verified native tools, goal lifecycle and scoped OmO registration limits",
);
