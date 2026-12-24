import { test } from "node:test";
import assert from "node:assert/strict";
import { runUlw, UlwRound, backupJobs, ulwDirective } from "../src/host/ulw.ts";
import { scenarios, grade, expected } from "./benchmark/scenarios.mjs";
const signal = new AbortController().signal;
const ok = async (role) => ({
  session_id: role,
  output: JSON.stringify({
    stopReason: "completed",
    output: [{ type: "text", text: role + " notes" }],
  }),
});
const run = (task, launch = ok, limit = 2, running = 0, roles = {}) =>
  runUlw({ roles, categories: {} }, task, { limit, running }, signal, launch);
test("ULW fallback distinguishes an offline deliverable from a network prohibition", async () => {
  for (const raw of [
    scenarios[0].prompt,
    "web research for an offline mirror",
    "在线检索版本信息",
  ]) {
    const pair = await run(raw);
    assert.match(pair.summary, /librarian \+ oracle$/);
    assert.match(pair.text, /librarian notes/);
  }
  assert.match((await run(scenarios[2].prompt)).summary, /metis \+ oracle$/);
  for (const raw of [
    scenarios[1].prompt,

    "禁止联网，解释在线检索",
    "offline only, no web research",
  ]) {
    assert.match((await run(raw)).summary, /explore \+ oracle$/);
  }
});
test("ULW uses spare slots from DSH and never changes its capacity", async () => {
  for (const running of [0, 1]) {
    let active = 0,
      peak = 0;
    const result = await run(
      "ulw",
      async (role) => {
        peak = Math.max(peak, ++active);
        await new Promise((resolve) => setImmediate(resolve));
        active--;
        return ok(role);
      },
      2,
      running,
    );
    assert.equal(peak, 2 - running);
    assert.equal(result.text.split("\n").length, 3);
  }
  let count = 0;
  await assert.rejects(
    run(
      "ulw",
      () => {
        count++;
      },
      1,
      1,
    ),
    /名额已满/,
  );
  assert.equal(count, 0);
});
test("ULW requires two distinct native ids, reports failed admissions and respects disabled roles", async () => {
  await assert.rejects(
    run("ulw", () => ok("same")),
    /1 个不同会话/,
  );
  await assert.rejects(
    run("ulw", async (role) => {
      if (role === "oracle") throw Error("denied");
      return ok(role);
    }),
    /denied/,
  );
  assert.match(
    (await run("ulw", ok, 2, 0, { oracle: { disabled: true } })).summary,
    /explore \+ metis$/,
  );
  await assert.rejects(
    run("ulw", ok, 2, 0, {
      metis: { disabled: true },
      oracle: { disabled: true },
    }),
    /启用至少两个/,
  );
});
test("ULW cancellation prevents a second queued assignment, and failed runs remain failures", async () => {
  const controller = new AbortController();
  let n = 0;
  await assert.rejects(
    runUlw(
      { roles: {}, categories: {} },
      "ulw",
      { running: 0, limit: 1 },
      controller.signal,
      async (role) => {
        n++;
        controller.abort();
        return ok(role);
      },
    ),
    { name: "AbortError" },
  );
  assert.equal(n, 1);
  const result = await run("ulw", async (role) =>
    role === "explore"
      ? ok(role)
      : { session_id: role, output: '{"stopReason":"error"}' },
  );
  assert.match(result.summary, /oracle \(error\)/);
});
test("mixed-workload quality checks score individual fields and handle missing output", () => {
  const plan = expected("general");
  assert.deepEqual(
    [
      plan.best.order,
      plan.best.total,
      plan.second.order,
      plan.second.total,
      plan.feasible,
      plan.optimumCount,
    ],
    ["CADEFB", 73, "CAFEDB", 79, 44, 1],
  );
  for (const id of ["local", "general", "online"]) {
    const key = expected(id);
    const result = grade(id, JSON.stringify(key));
    assert.equal(result.quality.passed, result.quality.total);
    assert.equal(grade(id, "not JSON").quality.passed, 0);
  }
});

const free = { limit: 4, running: 0 };
const defaults = { roles: {}, categories: {} };
test("ULW routes broad public and local requests to distinct evidence, respecting explicit offline constraints", () => {
  const headline = "帮我深度检索，获取今日AI热点新闻，并放到桌面 ulw";
  const jobs = backupJobs(defaults, headline);
  assert.equal(jobs.length, 4);
  assert.equal(new Set(jobs.map((j) => j.goal)).size, 4);
  assert.ok(jobs.every((j) => j.role === "librarian"));
  assert.match(ulwDirective(defaults, headline, free), /no local code survey/);
  assert.ok(
    backupJobs(defaults, "禁止联网 " + headline).every(
      (j) => j.role !== "librarian",
    ),
  );
  assert.deepEqual(
    backupJobs(
      defaults,
      "ulw 分析当前项目的代码架构，找出值得优化的地方。 ulw",
    ).map((j) => j.role),
    ["explore", "explore", "oracle", "metis"],
  );
});
test("ULW admits concurrent scopes once, skips canceled queued work and releases slots", async () => {
  const wave = new UlwRound("project", 7, { limit: 3, running: 2 });
  const gate = Promise.withResolvers();
  const launch = (id, ctrl = signal) =>
    wave.admit("explore", undefined, id, id, ctrl, async () => {
      if (id === "first task") await gate.promise;
      return ok(id);
    });
  const head = launch("first task");
  await assert.rejects(launch(" first   task "), /重复/);
  const cancel = new AbortController();
  const next = assert.rejects(launch("next", cancel.signal), {
    name: "AbortError",
  });
  const tail = launch("tail");
  cancel.abort();
  gate.resolve();
  await Promise.all([head, next, tail]);
  assert.deepEqual(
    wave.children.map((c) => c.id),
    ["first task", "tail"],
  );
});
test("ULW notices a missing public source and gives only one replan opportunity", async () => {
  const wave = new UlwRound("今日 AI 热点新闻", 1, free);
  for (const role of ["oracle", "explore"])
    await wave.admit(role, undefined, role, role, signal, () => ok(role));
  assert.match(wave.planReminder(), /public research task/);
  assert.equal(wave.planReminder(), undefined);
  const another = new UlwRound("ulw 读源码", 1, free);
  assert.match(another.planReminder(), /missing independent/);
  assert.equal(another.planReminder(), undefined);
});
test("ULW recovers one blank read-only session once and never retries failed or writing roles", async () => {
  const ids = [];
  const result = await runUlw(
    defaults,
    "ulw",
    free,
    signal,
    () => assert.fail("unnecessary worker"),
    ["explore", "oracle", "sisyphus-junior"].map((role) => ({
      role,
      title: role,
      id: role,
      reason: role === "oracle" ? "error" : "empty",
    })),
    async (id) => {
      ids.push(id);
      return {
        session_id: id,
        output: '{"stopReason":"completed","output":" "}',
      };
    },
  );
  assert.deepEqual(ids, ["explore"]);
  assert.match(result.text, /Incomplete work/);
  assert.match(result.summary, /explore \(empty\)/);
});
