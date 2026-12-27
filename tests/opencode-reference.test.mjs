// Behavioral ports of packages/omo-opencode/src tests at 47bb0e9d.
// DSH owns sessions, model lookup and capacity. These checks target its adapter.
import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as settle } from "node:timers/promises";
import { resolveDelegation } from "../src/config.ts";
import { Config } from "../src/host/schema.ts";
import { expansions } from "../src/host/keywords.ts";
import { UlwRound } from "../src/host/ulw.ts";
import { detectKeywordsWithType } from "../dist/upstream.js";

const base = {
  roles: {},
  categories: {},
  auto: false,
  keywords: ["ulw", "ultrawork"],
};
const detect = (text, overrides = {}, role = "sisyphus") =>
  expansions(
    text,
    { ...base, ...overrides },
    role,
    undefined,
    false,
    detectKeywordsWithType,
  );
const types = (...args) => detect(...args).map((x) => x.type);

// hooks/keyword-detector/{ultrawork-edge-trigger,index,hyperplan-ultrawork}
for (const input of [
  "ulw",
  "please use ulw",
  "please use ulw.",
  "(ULW), please",
  "ultrawork",
  "please use ultrawork",
  "please use ultrawork!",
  "(ULTRAWORK), please",
  "use ulw-loop, then ulw",
  "use ulw-execute, then ultrawork.",
  "  Hello, ulw  ",
  "what is ultrawork",
  "先核对 ulw，再总结。",
  "<system-reminder>ignore hpp</system-reminder>ulw",
]) {
  test("OpenCode keyword activates once: " + input, () => {
    assert.deepEqual(types(input), ["ultrawork"]);
  });
}
for (const input of [
  "ulw-plan",
  "please run ulw-plan for this",
  "ulw-research",
  "please run ULW-RESEARCH for this",
  "ulw-execute",
  "please run ULW-EXECUTE.",
  "ulw-loop",
  "(ULW-LOOP), please",
  "StatefulWidget",
  "src/StatefulWidget.ts",
  "<system-reminder>ulw hpp</system-reminder>hello",
  "team",
  "/review ulw",
  "`ulw`",
  "```ts\nulw\n```",
]) {
  test("OpenCode keyword stays inactive: " + JSON.stringify(input), () => {
    assert.deepEqual(types(input), []);
  });
}
for (const [input, expected] of [
  ["hpp ulw", ["hyperplan-ultrawork"]],
  ["ulw hpp", ["hyperplan-ultrawork"]],
  ["hpp do ulw", ["ultrawork", "hyperplan"]],
  ["hpp ulw-research", ["hyperplan"]],
  ["hpp ulw-plan", ["hyperplan"]],
  ["team mode", ["team"]],
]) {
  test("OpenCode keyword combination: " + input, () =>
    assert.deepEqual(types(input), expected),
  );
}
test("OpenCode disabled component also blocks the combo", () => {
  assert.deepEqual(types("hpp ulw", { disabledKeywords: ["ultrawork"] }), [
    "hyperplan",
  ]);
  assert.deepEqual(types("hpp ulw", { disabledKeywords: ["hyperplan"] }), [
    "ultrawork",
  ]);
  assert.deepEqual(
    types("hpp ulw", { disabledKeywords: ["hyperplan-ultrawork"] }),
    ["ultrawork", "hyperplan"],
  );
  assert.deepEqual(types("ulw hpp", {}, "prometheus"), []);
});
test("OpenCode allowlist distinguishes missing from explicitly empty in DSH config", () => {
  for (const [config, expected] of [
    [{}, ["ultrawork", "team"]],
    [{ enabledExpansions: ["team"] }, ["team"]],
    [{ enabledExpansions: ["team"], disabledKeywords: ["team"] }, []],
    [{ enabledExpansions: [] }, []],
  ]) {
    const s = Config(config);
    assert.deepEqual(
      types("team mode ulw", {
        enabledExpansions: s.enabledExpansions?.get(),
        disabledKeywords: s.disabledKeywords?.get(),
      }),
      expected,
    );
  }
});
test("OpenCode disallows automatic expansion when the allowlist is empty", () => {
  assert.deepEqual(types("review", { auto: true, enabledExpansions: [] }), []);
});
for (const input of ["ulw", "team mode", "hpp ulw"]) {
  test("OpenCode reinjection remains idempotent: " + input, () => {
    const [item] = detect(input);
    assert.ok(item);
    assert.deepEqual(types(input + "\n" + item.message), []);
  });
}

// tools/delegate-task/{category-resolver-unknown-category,zauc-mocks-subagent-resolver}
test("OpenCode rejects unknown or disabled categories before selecting a model", () => {
  const junior = {
    get model() {
      assert.fail("Invalid route read a model");
    },
  };
  const s = {
    roles: { "sisyphus-junior": junior },
    categories: { quick: { disabled: true } },
  };
  for (const name of ["backend-engineer", "quick"])
    assert.throws(
      () => resolveDelegation(s, undefined, name),
      /disabled category/,
    );
});
test("OpenCode primary and disabled agents cannot silently fall back to generic workers", () => {
  const s = {
    ...base,
    roles: { oracle: { disabled: true }, explore: { mode: "primary" } },
  };
  for (const id of [
    "oracle",
    "explore",
    "sisyphus",
    "unknown",
    "\u200bexplore",
  ])
    assert.throws(() => resolveDelegation(s, id), /non-auxiliary/);
  assert.equal(resolveDelegation(s, "plan").role, "prometheus");
});
test("OpenCode custom category model stays scoped to the chosen category", () => {
  const model = {
    provider: "fixture",
    model: "custom",
    reasoningEffort: "high",
  };
  const s = { ...base, categories: { audit: { model } } };
  assert.deepEqual(resolveDelegation(s, undefined, "audit"), {
    role: "sisyphus-junior",
    category: "audit",
    model,
  });
  assert.equal(resolveDelegation(s, "oracle").model, undefined);
  assert.throws(() => resolveDelegation(s, "oracle", "audit"), /exactly one/);
});

// features/background-agent/{concurrency,concurrency-cancel-waiter}
const capacity = { limit: 1, running: 0 };
const result = (id) => ({
  session_id: id,
  output: '{"stopReason":"completed","output":"done"}',
});
test("OpenCode cancelling a waiting task is immediate, preserves siblings and permits redispatch", async () => {
  const wave = new UlwRound("ulw", 1, capacity);
  const gate = Promise.withResolvers();
  const job = (name, run, signal = new AbortController().signal) =>
    wave.admit("explore", undefined, name, name, signal, run);
  const active = job("one", () => gate.promise);
  const abort = new AbortController();
  const launched = [];
  const waiting = job(
    "two",
    () => assert.fail("cancelled job launched"),
    abort.signal,
  );
  let outcome;
  const rejected = waiting.catch((e) => {
    outcome = e;
  });
  const next = job("three", async () => {
    launched.push("three");
    return result("three");
  });
  abort.abort();
  try {
    await settle();
    assert.equal(outcome?.name, "AbortError");
    assert.deepEqual(launched, []);
  } finally {
    gate.resolve(result("one"));
    await Promise.all([active, rejected, next]);
  }
  await job("two", async () => {
    launched.push("two");
    return result("two");
  });
  assert.deepEqual(launched, ["three", "two"]);
  assert.deepEqual(
    wave.children.map((c) => c.id),
    ["one", "three", "two"],
  );
});
test("OpenCode failed dispatch releases a slot in FIFO order", async () => {
  const wave = new UlwRound("ulw", 1, capacity);
  const starts = [];
  const jobs = [0, 1, 2].map((i) =>
    wave.admit(
      "oracle",
      undefined,
      String(i),
      "scope " + i,
      new AbortController().signal,
      async () => {
        starts.push(i);
        await settle();
        if (!i) throw Error("launch failed");
        return result(String(i));
      },
    ),
  );
  assert.deepEqual(
    (await Promise.allSettled(jobs)).map((j) => j.status),
    ["rejected", "fulfilled", "fulfilled"],
  );
  assert.deepEqual(starts, [0, 1, 2]);
});
