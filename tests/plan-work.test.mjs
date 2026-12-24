import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import {
  parsePlanChecklist,
  planTaskRows,
  DEFAULT_STALE_WORK_THRESHOLD_MS,
} from "../dist/upstream.js";
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    return next(spec, ctx);
  },
});
const { PlanWork, workSchema, binding, taskFor } =
  await import("../src/host/plan-work.ts");
hooks.deregister();

function memory() {
  const rows = new Map();
  return {
    get: (key) => rows.get(key),
    async put(key, value) {
      rows.set(key, workSchema.parse(value));
    },
    async update(key, fn) {
      let v = workSchema.parse(fn(rows.get(key)));
      rows.set(key, v);
      return v;
    },
  };
}
function plan(...rows) {
  const text = "## TODOs\n" + rows.join("\n");
  return {
    file: "test.md",
    ...parsePlanChecklist(text),
    tasks: planTaskRows(text),
  };
}
const open = plan("- [ ] 1. Design"),
  done = plan("- [x] 1. Design"),
  b = binding("main", "work", "test.md"),
  auth = (id) => id === "known",
  child = { agent: "oracle", child: "known" };
async function active() {
  const store = memory(),
    w = new PlanWork(store);
  await w.start(b, open, 100);
  await w.bind(b, taskFor(open), child, 200);
  return { store, w };
}

test("Atlas tracks only unambiguous, top-level numbered tasks", () => {
  const sample = plan(
    "~~~",
    "- [x] 1. Fenced",
    "~~~",
    "  - [x] 1. Nested",
    "- [~] 2. Waiting",
    "- [ ] 3. Build",
  );
  assert.equal(sample.total, 2);
  assert.equal(taskFor(sample).title, "Build");
  assert.equal(taskFor(plan("- [ ] 1. Design", "- [ ] 1. Replace")), undefined);
  assert.equal(taskFor(plan("- [~] 1. Wait")), undefined);
  assert.equal(
    taskFor(
      plan(
        "- [x] 1. Done",
        "## Final Verification Wave",
        "- [ ] F1. Review",
        "- [ ] F2. Review",
      ),
    ),
    undefined,
  );
});
test("Atlas resumes only this item in the same DSH parent, plan and workspace", async () => {
  const { store } = await active();
  const w = new PlanWork(store);
  assert.match(
    w.resume(binding("main", "./work/.", "test.md"), open, auth),
    /session_id="known"/,
  );
  assert.equal(
    w.resume(b, open, () => false),
    "",
  );
  for (const alt of [
    binding("other", "work", "test.md"),
    binding("main", "elsewhere", "test.md"),
    binding("main", "work", "else.md"),
  ]) {
    assert.equal(w.resume(alt, open, auth), "");
  }
  for (const changed of [
    plan(),
    plan("- [ ] 1. Changed"),
    plan("- [ ] 1. Design", "- [x] 1. Design"),
  ]) {
    const { w: fresh } = await active();
    await fresh.reconcile(b, changed, false, 500);
    assert.equal(fresh.get(b).tasks.length, 0);
    assert.equal(fresh.resume(b, open, auth), "");
  }
});
test("Atlas stores actual task end, reserves one notice and retries rejected delivery", async () => {
  const { store, w } = await active();
  await w.reconcile(b, done, false, 2700);
  const wake = new PlanWork(store);
  const outcomes = await Promise.all([
    w.reconcile(b, done, true, 3000),
    wake.reconcile(b, done, true, 3100),
  ]);
  const notices = outcomes.filter((v) => v.notice);
  assert.equal(notices.length, 1);
  assert.match(notices[0].notice, /BOULDER COMPLETE:[\s\S]*1 Design: 2s/);
  assert.equal(wake.get(b).tasks[0].end, 2700);
  assert.equal(wake.get(b).end, 2700);
  await w.releaseNotice(b, notices[0].work);
  assert.ok((await wake.reconcile(b, done, true, 3600)).notice);
  await w.releaseNotice(b, notices[0].work);
  assert.equal((await wake.reconcile(b, done, true, 3800)).notice, undefined);
  await wake.reconcile(b, open, false, 4000);
  assert.equal(wake.resume(b, open, auth), "");
  assert.ok((await wake.reconcile(b, done, true, 4100)).notice);
});
test("Empty or blocked plans never complete and cancelled children cannot resume", async () => {
  for (const sample of [plan(), plan("- [~] 1. Design")]) {
    const { w } = await active();
    assert.equal((await w.reconcile(b, sample, true, 400)).notice, undefined);
    assert.equal(w.resume(b, sample, auth), "");
  }
  const { w } = await active();
  await w.cancel(b, "other", 300);
  assert.ok(w.resume(b, open, auth));
  await w.cancel(b, "known", 160);
  assert.equal(w.resume(b, open, auth), "");
  assert.equal(w.get(b).tasks[0].end, 200);
  await w.bind(b, taskFor(open), child, 800);
  assert.equal(w.get(b).tasks[0].start, 800);
});
test("Stale plans and explicit stops wait for an explicit restart", async () => {
  const { w } = await active();
  const late = 200 + DEFAULT_STALE_WORK_THRESHOLD_MS + 1;
  assert.equal((await w.reconcile(b, open, false, late)).work.staleSince, late);
  assert.equal(w.resume(b, open, auth), "");
  assert.equal((await w.reconcile(b, done, true, late + 1)).notice, undefined);
  await w.start(b, open, late + 2);
  assert.ok(w.resume(b, open, auth));
  await w.pause(b, late + 3);
  await w.bind(b, taskFor(open), { ...child, child: "forged" }, late + 4);
  assert.equal(w.get(b).tasks[0].child, "known");
  assert.equal((await w.reconcile(b, done, true, late + 5)).notice, undefined);
});
