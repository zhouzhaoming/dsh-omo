import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-board-[a-f0-9]{8}$/);
const fixture = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const dir = join(home, "sessions"),
  rows = {};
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
  assert.equal(header.cwd, join(home, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_BOARD_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !rows[key]);
  // Exclude automatic session-title requests, which have no tool catalog.
  const requests = fixture.filter(
    (r) => r.tag === "OMO_TEST_BOARD_" + key && r.tools.length > 0,
  );
  assert.ok(requests.length > 0, key);
  const tools = [
    ...new Set(
      requests.flatMap((r) =>
        r.tools.filter(
          (n) =>
            n.startsWith("team_task_") ||
            /^task_(create|list|update|get)$/.test(n),
        ),
      ),
    ),
  ].sort();
  const results = get("tool/result").map((r) => r.message);
  const answers = get("tool/call").map((c) => {
    const result = results.find((r) => r.toolCallId === c.callId);
    assert.ok(result, c.name);
    if (c.name === "subagent") return { delegated: !result.isError };
    const raw = result.content.map((p) => p.text).join("");
    return result.isError
      ? { error: raw.split("\n")[0].slice(0, 120) }
      : JSON.parse(raw);
  });
  rows[key] = {
    session: header.id,
    parent: header.parentSession,
    turns: get("turn/end").map((e) => e.reason.kind),
    journal: get("team/task").length,
    tools,
    adapted: [...new Set(requests.map((r) => r.board_fields))],
    answers,
  };
}
fs.writeFileSync(
  join(home, "board.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
assert.equal(Object.keys(rows).length, 10);
for (const [key, row] of Object.entries(rows)) {
  assert.deepEqual(
    row.turns,
    Array(["DELETE", "DENY", "FIELDS"].includes(key) ? 2 : 1).fill("completed"),
    key,
  );
  assert.deepEqual(
    row.tools,
    ["team_task_create", "team_task_get", "team_task_list", "team_task_update"],
    key,
  );
  assert.deepEqual(row.adapted, [!["OFF", "NATIVE"].includes(key)], key);
}
const a = rows.FIELDS.answers;
assert.equal(rows.FIELDS.journal, 5);
assert.equal(a[0].thread_id, rows.FIELDS.session);
assert.equal(a[0].parent_id, "original");
assert.equal(a[0].repo_url, "https://example.com/project");
assert.equal(a[0].active_form, "Reviewing");
assert.deepEqual(a[3].blockedBy, ["task-1", "task-2"]);
assert.deepEqual(a[4].blocks, ["task-2", "task-3"]);
assert.equal(a[4].active_form, "Checking");
assert.deepEqual(a[4].metadata, { score: 2, nested: { ok: true } });
assert.match(a[5].error, /stale team task/);
for (const check of [a[6], a[8].tasks[0], a[10], a[11].tasks[0]])
  assert.deepEqual(check, a[4]);
assert.deepEqual(a[3], a[7]);
assert.equal(a[8].nextCursor, 2);
assert.equal(a[9].tasks[0].id, "task-3");
assert.equal(rows.SEPARATE.answers[1].id, "task-1");
assert.equal(rows.SEPARATE.answers[1].thread_id, rows.SEPARATE.session);
assert.equal(rows.SEPARATE.answers[1].metadata, undefined);
for (const key of ["OFF", "NATIVE"])
  assert.equal(rows[key].answers[1].thread_id, undefined);
const l = rows.LIST.answers;
assert.equal(rows.LIST.journal, 7);
assert.deepEqual(
  l[7].tasks.map((t) => t.id),
  ["task-2", "task-4"],
);
assert.deepEqual(l[7].tasks[0].blockedBy, []);
assert.equal(l[7].tasks[0].ready, true);
assert.equal(l[8].nextCursor, 1);
assert.deepEqual(l[8].tasks.concat(l[9].tasks), l[7].tasks);
assert.deepEqual(
  l[10].tasks.map((t) => t.id),
  ["task-1"],
);
assert.deepEqual(l[11].blockedBy, ["task-1"]);
const invalid = rows.INVALID;
assert.equal(invalid.journal, 1);
assert.deepEqual(
  invalid.answers.map((a) => !!a.error),
  [true, false, true, true, false],
);
assert.equal(invalid.answers.at(-1).revision, 1);
assert.ok(
  rows.DELETE.answers
    .slice(1, 4)
    .every((t) => t.status === "deleted" && !t.metadata),
);
assert.deepEqual(rows.DELETE.answers.at(-1).tasks, []);
assert.match(rows.DENY.answers[1].error, /permission denied/);
assert.deepEqual(rows.DENY.answers[0], rows.DENY.answers[3]);
assert.equal(rows.PEER.parent, rows.MEMBER.session);
assert.deepEqual(rows.PEER.answers[0], rows.MEMBER.answers[0]);
assert.match(rows.PEER.answers[1].error, /owner or Team Lead/);
assert.deepEqual(rows.MEMBER.answers[0], rows.MEMBER.answers[2]);
console.log(
  "Verified native board annotations, CAS, filters, cold reopen, role checks and member ownership",
  Object.keys(rows).length,
);
