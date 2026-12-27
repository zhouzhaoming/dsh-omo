import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeUlw, UlwRound, offline, ulwDirective } from "../src/host/ulw.ts";
import { scenarios, grade, expected } from "./benchmark/scenarios.mjs";
const signal = new AbortController().signal;
const ok = async (role) => ({
  session_id: role,
  output: JSON.stringify({
    stopReason: "completed",
    output: [{ type: "text", text: role + " notes" }],
  }),
});
test("ULW can finish without workers, including when all slots are busy", async () => {
  for (const cap of [{ limit: 3, running: 0 }, { limit: 1, running: 1 }]) {
    const wave = new UlwRound("ulw", 1, cap);
    const result = await summarizeUlw(cap, signal, wave.children, () =>
      assert.fail("No repair without a child"),
    );
    assert.equal(result, undefined);
  }
});
test("one requested specialist stays the only owner and reports its actual outcome", async () => {
  for (const status of ["completed", "error", "aborted"]) {
    const wave = new UlwRound("ulw", 1, free);
    await wave.admit("explore", undefined, "source", "one", signal, async () => ({
      session_id: "original",
      output: JSON.stringify({ stopReason: status, output: "found" }),
    }));
    const report = await summarizeUlw(free, signal, wave.children);
    assert.equal(report.text.split("\n").length, 2);
    assert.equal(JSON.parse(report.text.split("\n")[1]).stopReason, status);
    assert.deepEqual(wave.children.map((c) => c.id), ["original"]);
  }
});
test("ULW observes the available DSH capacity without forcing a parallel batch", async () => {
  for (const running of [0, 1, 2]) {
    const cap = { limit: 2, running };
    const wave = new UlwRound("ulw", 1, cap);
    let active = 0, peak = 0;
    const jobs = ["a", "b", "c"].map((id) =>
      wave.admit("explore", undefined, id, id, signal, async () => {
        peak = Math.max(peak, ++active);
        await new Promise((resolve) => setImmediate(resolve));
        active--;
        return ok(id);
      }),
    );
    if (running === cap.limit) {
      for (const job of jobs) await assert.rejects(job, /名额已满/);
    } else {
      await Promise.all(jobs);
      assert.equal(wave.children.length, 3);
    }
    assert.equal(peak, cap.limit - running);
  }
});
test("ULW honors an abort before reading results", async () => {
  await assert.rejects(
    summarizeUlw(free, AbortSignal.abort(), []),
    { name: "AbortError" },
  );
});
test("offline deliverables do not prohibit public lookups", () => {
  for (const query of [scenarios[0].prompt, "web research for an offline mirror"])
    assert.equal(offline(query), false);
  for (const query of [scenarios[1].prompt, "禁止联网，解释在线检索", "offline only, no web research"])
    assert.equal(offline(query), true);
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
test("ULW recommends useful specialists without setting a quota", () => {
  for (const task of ["ulw", "ulw 新增文件", "ulw 分析代码", "ulw 今日热点新闻"]) {
    const message = ulwDirective(defaults, task, free);
    assert.match(message, /Strongly prefer DSH native subagents/);
    assert.match(message, /single specialist/);
    assert.doesNotMatch(message, /at least two|first response|at least one additional|3–5/i);
  }
  assert.match(ulwDirective(defaults, "今日 AI 热点新闻", free), /no local code survey/);
  assert.match(ulwDirective(defaults, "ulw 离线核对 Word 和 Excel", free), /Network access is forbidden/);
  assert.match(ulwDirective(defaults, "ulw", { limit: 1, running: 1 }), /directly/);
});
test("ULW scopes lookups and verifies delivery with or without a worker", () => {
  for (const cap of [free, { limit: 1, running: 1 }]) {
    const prompt = ulwDirective(defaults, "ulw 核对汇总表", cap);
    assert.match(prompt, /Read named inputs directly/);
    assert.match(prompt, /Narrow broad or timed-out searches/);
    assert.match(prompt, /version and permission conditions/);
    assert.match(prompt, /totals and test counts from observed data/);
    assert.match(prompt, /round only at the end/);
    assert.equal(prompt.includes("Enabled roles:"), cap === free);
  }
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
test("ULW recovers one blank read-only session once and never retries failed or writing roles", async () => {
  const ids = [];
  const result = await summarizeUlw(
    free,
    signal,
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
