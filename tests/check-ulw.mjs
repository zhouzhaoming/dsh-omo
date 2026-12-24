import assert from "node:assert/strict";
import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-ulw-[a-f0-9]{8}$/);
const sessions = join(home, "sessions"),
  parents = {},
  children = [];
const requests = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const two = [
  "PAIR",
  "ONLINE",
  "MIRROR",
  "NEGATIVE",
  "SERIAL",
  "CUSTOM",
  "AUTO",
  "DUP",
  "BACKUP",
  "MODELS",
  "FAILED",
];
const none = ["OFF", "NORMAL", "NOHOOK", "NOKEY", "PLANNER", "CODE"];
const blocked = ["FEW", "DENY", "LIMIT"];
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
      /ULW read-only assignment: (explore|oracle|metis|librarian)/,
    )?.[1];
    assert.ok(role);
    assert.equal(h.delegationDepth, 1);
    const label = get("subagent/descriptor")[0].label;
    assert.match(label, / · ULW · /);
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
          if (stopReason === "completed") assert.equal(findings, "OMO_SMOKE");
          return { role, id: session_id, reason: stopReason };
        }),
    );
    parents[key] = { id: h.id, turns, summaries, links };
    if (blocked.includes(key)) {
      // An unexecuted first response may trigger the minimum-work fallback.
      assert.equal(headers.length, key === "FEW" ? 1 : 0);
      assert.deepEqual(turns, ["error"]);
      assert.match(
        get("turn/end")[0].reason.error.message,
        /至少需要两个原生子代理/,
      );
    } else {
      assert.deepEqual(
        turns,
        Array(key === "DOUBLE" ? 3 : 1).fill("completed"),
      );
      if (two.includes(key))
        assert.ok(
          requests.some((r) => r.tag === "OMO_TEST_ULW_" + key && r.ulw_pair),
        );
    }
  }
}
assert.deepEqual(
  Object.keys(parents).sort(),
  [...two, ...none, ...blocked, "DOUBLE"].sort(),
);
assert.equal(new Set(children.map((c) => c.id)).size, children.length);
for (const [key, p] of Object.entries(parents)) {
  const kids = children
    .filter((c) => c.parent === p.id)
    .sort((a, b) => a.start - b.start);
  const count = key === "DOUBLE" ? 4 : two.includes(key) ? 2 : 0;
  assert.equal(kids.length, count, key);
  assert.equal(p.summaries.length, count / 2, key);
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
    assert.deepEqual(kids.map((c) => c.key).sort(), [
      "AGAIN",
      "AGAIN",
      "DOUBLE",
      "DOUBLE",
    ]);
  for (let i = 0; i < count; i += 2)
    assert.deepEqual(
      p.links.slice(i, i + 2).map((l) => l.role),
      ["ONLINE", "MIRROR"].includes(key)
        ? ["librarian", "oracle"]
        : ["explore", key === "BACKUP" ? "metis" : "oracle"],
    );
  if (key === "PAIR") assert.ok(kids[1].start < kids[0].end);
  if (key === "SERIAL") assert.ok(kids[1].start >= kids[0].end);
}
assert.equal(children.length, 26);
fs.writeFileSync(
  join(home, "ulw.json"),
  JSON.stringify({ parents, children }, null, 2) + "\n",
);
console.log(
  "Verified ULW minimum in 21 DSH sessions and 26 direct native child sessions",
);
