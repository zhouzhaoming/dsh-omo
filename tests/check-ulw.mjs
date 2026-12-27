import assert from "node:assert/strict";
import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-ulw-[a-f0-9]{8}$/);
const sessions = join(home, "sessions"),
  parents = {},
  children = [];
const planned = {
  PAIR: ["explore", "oracle"],
  ONLINE: ["librarian"],
  MIRROR: ["librarian", "oracle"],
  NEGATIVE: ["explore"],
  SERIAL: ["explore", "oracle"],
  DOUBLE: ["explore", "metis"],
  MODELS: ["explore", "oracle"],
  FAILED: ["explore", "oracle"],
  FEW: ["explore"],
  BACKUP: ["metis"],
};
const direct = ["CUSTOM", "AUTO", "DUP", "DENY", "LIMIT"];
const inactive = ["OFF", "NORMAL", "NOHOOK", "NOKEY", "PLANNER", "CODE"];
for (const f of fs
  .readdirSync(sessions, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...ev] = zstdDecompressSync(fs.readFileSync(join(sessions, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  const turns = get("turn/end").map((d) => d.reason.kind);
  const input = JSON.stringify(get("agent/inbox/spliced"));
  const key = input.match(/OMO_TEST_ULW_([A-Z]+)/)?.[1];
  assert.ok(key);
  const users = get("user/message"),
    headers = get("request/header");
  if (h.parentSession) {
    const role = JSON.stringify(users).match(
      /Fixture owner: (explore|oracle|metis|librarian)/,
    )?.[1];
    assert.ok(role);
    assert.equal(h.delegationDepth, 1);
    const label = get("subagent/descriptor")[0].label;
    assert.ok(label.endsWith("Review " + role));
    assert.deepEqual(turns, [
      key === "FAILED" && role === "oracle" ? "error" : "completed",
    ]);
    assert.equal(get("tool/call").length, 0);
    const { model, reasoningEffort } = headers[0].header.config;
    if (key === "MODELS")
      assert.deepEqual(
        [model, reasoningEffort],
        role === "oracle"
          ? ["gpt-5.5-omo-test", "medium"]
          : ["omo-think", "low"],
      );
    children.push({
      key,
      id: h.id,
      parent: h.parentSession,
      role,
      label,
      turns,
      model,
      reasoningEffort,
      start: h.createdAt,
      end: ev.find((e) => e.type === "turn/end").time,
    });
  } else {
    assert.ok(!parents[key]);
    const notices = users.filter(
      (u) =>
        u.source?.kind === "dsh-omo" &&
        u.source.summary?.startsWith("OMO · ULW ·"),
    );
    const summaries = notices.map((u) => u.source.summary);
    const links = notices.flatMap((u) =>
      u.content[0].text
        .split("\n")
        .slice(1)
        .map((s) => {
          const { role, session_id, stopReason, findings } = JSON.parse(s);
          assert.equal(findings, undefined, "do not copy an existing tool result");
          return { role, id: session_id, reason: stopReason };
        }),
    );
    parents[key] = { id: h.id, turns, summaries, links };
    assert.deepEqual(
      turns,
      Array(key === "DOUBLE" ? 3 : 1).fill("completed"),
      key,
    );
    const activation = users.filter((u) =>
      u.source?.kind === "dsh-omo" &&
      u.content[0]?.text?.includes("ULW · This user turn only."),
    );
    assert.equal(activation.length, inactive.includes(key) ? 0 : key === "DOUBLE" ? 2 : 1, key);
    assert.doesNotMatch(JSON.stringify(users), /at least TWO distinct|at least two sessions|至少需要两个原生/);
    if (!planned[key]) {
      assert.equal(get("tool/call").length, 0, key);
      assert.equal(headers.length, 1, key);
    }
  }
}
assert.deepEqual(
  Object.keys(parents).sort(),
  [...Object.keys(planned), ...direct, ...inactive].sort(),
);
assert.equal(new Set(children.map((c) => c.id)).size, children.length);
for (const [key, p] of Object.entries(parents)) {
  const kids = children
    .filter((c) => c.parent === p.id)
    .sort((a, b) => a.start - b.start);
  const count = planned[key]?.length ?? 0;
  assert.equal(kids.length, count, key);
  assert.equal(p.summaries.length, key === "DOUBLE" ? 2 : Number(count > 0), key);
  assert.deepEqual(
    p.links.map((l) => l.id).sort(),
    kids.map((k) => k.id).sort(),
  );
  for (const c of kids) {
    const item = p.links.find((l) => l.id === c.id);
    assert.equal(item.role, c.role);
    assert.equal(item.reason, c.turns[0]);
  }
  if (key === "DOUBLE")
    assert.deepEqual(kids.map((c) => c.key), ["DOUBLE", "AGAIN"]);
  assert.deepEqual(
    p.links.map((l) => l.role).sort(),
    [...(planned[key] ?? [])].sort(),
    key,
  );
  if (key === "PAIR") assert.ok(kids[1].start < kids[0].end);
  if (key === "SERIAL") assert.ok(kids[1].start >= kids[0].end);
}
assert.equal(children.length, Object.values(planned).flat().length);
fs.writeFileSync(
  join(home, "ulw.json"),
  JSON.stringify({ parents, children }, null, 2) + "\n",
);
console.log(
  `Verified optional ULW delegation in ${Object.keys(parents).length} DSH sessions and ${children.length} direct children`,
);
