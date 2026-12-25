import test from "node:test";
import assert from "node:assert/strict";
import { Assignments } from "../src/host/assignments.ts";
import { historySources, localAddition } from "../src/host/evidence.ts";
import { backupJobs, ulwDirective, UlwRound } from "../src/host/ulw.ts";
import { readSessions } from "../src/host/session-query.ts";

const task = "我补一个消息来源：重要事项汇总";
test("incremental evidence is workspace-scoped, offline stays offline, code edits are not source additions", () => {
  const a = new Assignments();
  const first = a.begin("a", "禁止联网。总结每日日志", "one");
  first.evidenceLog.finish("id", "explore", "delivered");
  assert.equal(a.begin("a", task, "one").intent.offlineOnly, true);
  const next = a.begin("a", task, "two");
  assert.deepEqual(next.evidenceLog.refs, []);
  assert.equal(localAddition("请增加文件上传功能"), false);
  assert.equal(localAddition("不要追加资料"), false);
});
const settings = { roles: {}, categories: {} };
test("four named histories get four distinct local assignments, no automatic cross-profile access", () => {
  const query =
    "总结最近7个工作日的工作内容：每日日志/202612.md、本机OpenCode会话、本机Codex会话、本机DeepSeekHarness会话";
  const jobs = backupJobs(settings, query);
  assert.deepEqual(
    jobs.map((x) => x.title),
    ["工作日志取材", "OpenCode取材", "Codex取材", "DSH取材"],
  );
  assert.ok(jobs.every((x) => x.role === "explore"));
  assert.match(
    ulwDirective(settings, query, { limit: 2, running: 0 }),
    /工作日志, OpenCode, Codex, DSH/,
  );
  assert.deepEqual(historySources("总结会话，排除 Codex 和 OpenCode"), []);
  assert.deepEqual(historySources("比较 OpenCode 和 Codex 编码功能"), []);
  const a = new Assignments();
  const base = a.begin("main", query);
  assert.match(base.evidenceLog.windowGuide(), /local zone/);
  assert.equal(a.begin("main", task).evidenceLog.asOf, base.evidenceLog.asOf);
});
const origin = {
  id: "current",
  parentSession: "main",
  cwd: process.cwd(),
  createdAt: 0,
};
test("activity window includes older sessions without widening permissions; pagination survives empty pages", async () => {
  const rows = [
    { id: "old", createdAt: 1 },
    { id: "empty", createdAt: 2 },
    { id: "main", createdAt: 3 },
    { id: "child", parentSession: "old", createdAt: 4 },
    { id: "other", cwd: "D:/other", createdAt: 5 },
  ].map((h) => ({ header: { cwd: origin.cwd, ...h }, live: false }));
  const visited = [];
  const entry = (time, text) => ({
    type: "user/message",
    time,
    seq: time,
    data: { source: { kind: "user" }, content: [{ type: "text", text }] },
  });
  const store = {
    listSessions: async () => rows,
    readSession: async (id) => {
      visited.push(id);
      return {
        session: rows.find((r) => r.header.id === id).header,
        events:
          id === "empty"
            ? []
            : [
                entry(2, "old confidential"),
                entry(11, "new question"),
                entry(12, "next question"),
                {
                  type: "turn/end",
                  time: 13,
                  seq: 13,
                  data: { reason: { kind: "error" } },
                },
                entry(17, "future"),
              ],
      };
    },
  };
  const dates = {
    from_date: new Date(10).toISOString(),
    to_date: new Date(14).toISOString(),
  };
  const run = (name, args) =>
    readSessions(
      store,
      origin,
      name,
      { ...dates, by_activity: true, ...args },
      new AbortController().signal,
    );
  const first = await run("session_list", { limit: 1 });
  assert.equal(first.next_after_id, "empty");
  assert.deepEqual(first.sessions, []);
  const rest = await run("session_list", { after_id: first.next_after_id });
  assert.deepEqual(visited, ["empty", "old"]);
  assert.equal(rest.next_after_id, null);
  assert.equal(rest.sessions[0].lastTurn, "error");
  assert.deepEqual(rest.sessions[0].outcomes, { error: 1 });
  assert.equal(rest.sessions[0].firstUserSeq, 11);
  assert.equal(rest.sessions[0].lastTurnSeq, 13);
  const slice = await run("session_read", {
    session_id: "old",
    from_seq: 12,
    to_seq: 12,
  });
  assert.deepEqual(
    slice.messages.map((m) => m.seq),
    [12],
  );
  await assert.rejects(
    run("session_read", { session_id: "old", from_seq: 12, to_seq: 9 }),
  );
  assert.equal(rest.sessions[0].userMessages, 2);
  assert.doesNotMatch(JSON.stringify(rest), /question|confidential|future/);
  const read = await run("session_read", {
    session_id: "old",
    offset: 1,
    limit: 1,
  });
  assert.deepEqual(
    read.messages.map((m) => m.text),
    ["next question"],
  );
  await assert.rejects(run("session_read", { session_id: "other" }));
  await assert.rejects(run("session_list", { after_id: "missing" }));
  await assert.rejects(
    run("session_list", { to_date: new Date(5).toISOString() }),
  );
  assert.deepEqual(await run("session_list", { by_activity: false }), []);
  const before = store.readSession;
  store.readSession = async (id) => ({
    ...(await before(id)),
    session: { ...origin, id, cwd: "D:/other" },
  });
  await assert.rejects(
    run("session_read", { session_id: "old" }),
    /归属已变化/,
  );
});
test("the activity cursor survives large pages and every matching session appears once", async () => {
  const rows = Array.from({ length: 112 }, (_, i) => ({
    header: {
      ...origin,
      id: "session-" + String(i).padStart(4, "0") + "x".repeat(32),
      createdAt: i,
      parentSession: undefined,
    },
    live: false,
  }));
  const reader = {
    listSessions: async () => rows,
    readSession: async (id) => ({
      session: rows.find((r) => r.header.id === id).header,
      events: [
        {
          type: "session/title",
          seq: 1,
          time: 1000,
          data: { title: '"'.repeat(200) },
        },
        {
          type: "user/message",
          seq: 2,
          time: 1001,
          data: { source: { kind: "user" } },
        },
        {
          type: "turn/end",
          seq: 3,
          time: 1002,
          data: { reason: { kind: "completed" } },
        },
      ],
    }),
  };
  const ids = [];
  let cursor;
  do {
    const page = await readSessions(
      reader,
      origin,
      "session_list",
      { by_activity: true, limit: 200, after_id: cursor },
      new AbortController().signal,
    );
    assert.ok(JSON.stringify(page).length < 48000);
    assert.ok(page.scanned > 0 && page.scanned <= 100);
    ids.push(...page.sessions.map((s) => s.session_id));
    assert.ok(ids.length <= rows.length);
    cursor = page.next_after_id;
  } while (cursor);
  assert.equal(ids.length, rows.length);
  assert.equal(new Set(ids).size, rows.length);
});
test("additional local source: complementary scope only for a single tool request", () => {
  assert.equal(localAddition(task), true);
  for (const other of [
    "加一个按钮",
    "网上再加一份资料",
    "不要补充资料",
    "请新增组件",
    "add a web source",
  ])
    assert.equal(localAddition(other), false, other);
  assert.deepEqual(
    backupJobs(settings, task).map((j) => j.role),
    ["explore", "explore"],
  );
  const w = new UlwRound(task, 1, { limit: 2, running: 0 });
  const call = { type: "tool-call", name: "subagent", id: "a" };
  w.observeBatch([call, { ...call, id: "b" }]);
  assert.equal(w.supplementalCheck("a", settings), undefined);
  w.observeBatch([call]);
  assert.equal(w.supplementalCheck("b", settings), undefined);
  assert.match(w.supplementalCheck("a", settings).prompt, /missing dates/);
  assert.equal(w.supplementalCheck("a", settings), undefined);
});
test("delta inherits only typed references, disabled mode, unrelated requests and other sessions do not inherit", () => {
  const a = new Assignments();
  const base = a.begin("a", "总结最近7个工作日的 DSH 会话记录");
  base.start("one", "explore");
  base.evidenceLog.observe("one", "read", 42);
  base.end({ id: "one", role: "explore" }, "completed", "PRIVATE ANSWER");
  const incremental = a.begin("a", task);
  assert.match(incremental.evidenceLog.guide(), /one.*"reads":1/);
  assert.match(incremental.evidenceLog.guide(), /lastSourceEvent":42/);
  assert.match(incremental.evidenceLog.guide(), /session_list/);
  assert.doesNotMatch(incremental.evidenceLog.guide(), /PRIVATE|sensitive/);
  assert.equal(a.begin("b", task).evidenceLog.refs.length, 0);
  assert.equal(a.begin("a", "新问题").evidenceLog.guide(), "");
  a.clear("a");
  assert.equal(a.begin("a", task).evidenceLog.refs.length, 0);
});
