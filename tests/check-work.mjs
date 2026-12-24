import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join, relative } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-work-[a-f0-9]{8}$/);
const json = (file) => JSON.parse(fs.readFileSync(join(home, file), "utf8"));
const ledger = Object.values(
  json("storages/dsh_omo_plan_work.json").tables.works,
);
const dir = join(home, "sessions"),
  rows = {},
  children = new Map();
const again = ["TIMER", "OPEN", "RENAME", "STOP", "DONE", "TREE"];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...events] = zstdDecompressSync(
    fs.readFileSync(join(dir, file)),
  )
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const turns = get("turn/end").map((e) => e.reason.kind);
  assert.ok(
    turns.length && turns.every((t) => t === "completed"),
    JSON.stringify(turns),
  );
  if (header.parentSession) {
    children.set(header.id, { parent: header.parentSession, turns });
    continue;
  }
  const users = get("user/message");
  const key = JSON.stringify(users).match(/OMO_TEST_WAKE_([A-Z]+)/)?.[1];
  assert.ok(key && !rows[key]);
  const probe = (op) => json("probe-" + op + ".json");
  assert.deepEqual(probe(key), {
    id: header.id,
    kind: key === "BADTREE" ? "error" : "success",
  });
  if (key === "STOP" || key === "TREE")
    assert.equal(probe(key === "STOP" ? "STOPNOW" : "SWITCH").id, header.id);
  const reopened = users.findIndex((m) =>
    m.content[0]?.text?.includes("OMO_TEST_AGAIN_" + key),
  );
  assert.equal(reopened >= 0, again.includes(key));
  const notices = users.filter((m) => m.source?.kind === "dsh-omo");
  const completed = notices
    .filter((m) => m.source.summary === "OMO · 计划完成")
    .map((m) => m.content[0].text);
  const resumed =
    reopened < 0
      ? []
      : users
          .slice(reopened)
          .filter(
            (m) =>
              m.source?.kind === "dsh-omo" &&
              m.content[0].text.includes("Resume the existing"),
          );
  const results = get("tool/result");
  const calls = get("tool/call").map((c) => {
    const r = results.find((r) => r.message.toolCallId === c.callId);
    assert.ok(r && !r.message.isError, key);
    const args = JSON.parse(c.arguments);
    return { name: c.name, target: args.session_id, child: r.meta?.sessionId };
  });
  assert.equal(calls.length, results.length);
  const works = ledger
    .filter((w) => w.root === header.id)
    .map((w) => {
      assert.equal(w.file, "OMO_TEST_WORK_" + key + ".md");
      const location =
        relative(join(home, "work"), w.workspace).replaceAll("\\", "/") || ".";
      assert.ok([".", "alternate", ".agents/worktrees/qa"].includes(location));
      for (const t of w.tasks) assert.equal(t.owner, header.id);
      return {
        location,
        status: w.status,
        notified: w.nudged !== undefined,
        ms: w.end - w.start || undefined,
        tasks: w.tasks.map((t) => ({
          title: t.title,
          agent: t.agent,
          category: t.category,
          id: t.child,
          status: t.status,
          start: t.start - w.start,
          ...(t.end != null ? { end: t.end - w.start } : {}),
        })),
      };
    });
  const progress = notices
    .filter((m) => m.source.summary === "OMO · 继续计划")
    .map((m) => m.content[0].text);
  if (key === "FORGE")
    assert.ok(progress.some((text) => text.includes("0/1 completed, 1 open")));
  rows[key] = {
    id: header.id,
    turns,
    calls,
    works,
    completed,
    resumed: resumed.length,
    progress: progress.length,
  };
}

const keys = [
  "TIMER",
  "OPEN",
  "RENAME",
  "BLOCK",
  "HOOK",
  "STOP",
  "DONE",
  "EMPTY",
  "FORGE",
  "BADTREE",
  "TREE",
  "CHECKOUT",
];
assert.deepEqual(Object.keys(rows).sort(), keys.sort());
assert.equal(children.size, 6);
for (const [k, v] of Object.entries(rows)) {
  const approved = ["TIMER", "DONE", "TREE", "CHECKOUT"].includes(k);
  assert.equal(v.completed.length, approved ? 1 : 0, k);
  if (approved)
    assert.ok(
      v.completed[0].includes(
        'BOULDER COMPLETE: plan "OMO_TEST_WORK_' + k + '"',
      ),
    );
  assert.equal(v.works.filter((w) => w.notified).length, v.completed.length);
  assert.equal(
    v.works.length,
    ["HOOK", "BADTREE"].includes(k) ? 0 : k === "TREE" ? 2 : 1,
    k,
  );
  assert.equal(v.resumed > 0, k === "OPEN", k);
  assert.ok(v.progress <= 3, k);
  if (["HOOK", "EMPTY", "BLOCK", "BADTREE"].includes(k))
    assert.equal(v.progress, 0, k);
  if (!["TIMER", "OPEN", "TREE", "RENAME", "STOP"].includes(k))
    assert.equal(v.calls.length, 0, k);
  for (const c of v.calls.filter((c) => c.name === "subagent"))
    assert.deepEqual(children.get(c.child), {
      parent: v.id,
      turns: k === "OPEN" ? ["completed", "completed"] : ["completed"],
    });
}
const timer = rows.TIMER;
assert.deepEqual(
  timer.calls.map((c) => c.name),
  ["subagent", "read", "edit", "subagent", "read", "edit"],
);
const [one, two] = timer.works[0].tasks;
assert.equal(one.id, timer.calls[0].child);
assert.equal(two.id, timer.calls[3].child);
assert.deepEqual(
  [one.agent, two.agent, two.category],
  ["oracle", "sisyphus-junior", "quick"],
);
assert.ok(
  one.end - one.start >= 1000 &&
    one.end <= two.start &&
    two.end - two.start >= 1000,
);
assert.match(timer.completed[0], /- 1 DESIGN: \d+.*\n- 2 CODE: \d+/);
assert.equal(rows.OPEN.calls.length, 2);
assert.equal(rows.OPEN.calls[1].target, rows.OPEN.calls[0].child);
assert.equal(rows.OPEN.works[0].tasks[0].id, rows.OPEN.calls[1].child);
assert.equal(rows.STOP.works[0].status, "paused");
assert.equal(rows.RENAME.works[0].tasks.length, 0);
assert.equal(rows.TREE.works.find((w) => w.location === ".").tasks.length, 1);
assert.equal(
  rows.TREE.works.find((w) => w.location === "alternate").status,
  "completed",
);
assert.equal(rows.CHECKOUT.works[0].location, ".agents/worktrees/qa");
assert.match(
  fs.readFileSync(
    join(home, "work/.omo/plans/OMO_TEST_WORK_CHECKOUT.md"),
    "utf8",
  ),
  /\[ \] 1. DESIGN/,
);
fs.writeFileSync(join(home, "work.json"), JSON.stringify(rows, null, 2) + "\n");
console.log("Verified 12 native plan scenarios and 6 DSH children");
