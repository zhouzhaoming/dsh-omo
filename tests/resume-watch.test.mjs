import assert from "node:assert/strict";
import { test } from "node:test";
import { ResumeWatch } from "../src/host/child-resume.ts";
import { waitForChild } from "../src/host/supervision.ts";

const run = { id: "child", parentSessionId: "parent", runId: "activation" };
const owner = {};
const done = { ...run, stopReason: "completed", lastAssistantMessage: "exact" };
const text = (text) => ({ type: "text", text });
const notice = (id) => ({
  id,
  source: {
    kind: "subagent-settled",
    senderSessionId: "child",
    stopReason: "completed",
  },
  content: [
    text("summary"),
    text("Its closing message:"),
    text("verified"),
    { type: "reasoning", text: "hidden" },
  ],
});
function fixture(overrides = {}) {
  const notices = [notice("old")],
    recovered = [],
    interrupts = [];
  const control = new AbortController();
  const watch = new ResumeWatch({
    inbox: () => notices,
    valid: () => true,
    status: async () => "inactive",
    reconcile: (e) => recovered.push(e),
    interrupt: (who) => interrupts.push(who),
    ...overrides,
  });
  watch.start(run);
  watch.claim("current", owner);
  const wait = (ms = 500) => watch.wait("current", control.signal, ms, 5);
  return { watch, control, notices, recovered, interrupts, wait };
}
test("completion before sendMessage returns and duplicate / stale terminal events", async () => {
  const f = fixture();
  for (const field of ["runId", "id", "parentSessionId"])
    f.watch.end({ ...done, [field]: "other", stopReason: "error" });
  f.watch.end(done);
  f.watch.end({ ...done, stopReason: "error" });
  assert.deepEqual(await f.wait(), done);
  assert.deepEqual(f.recovered, []);
});
test("a dropped end edge is reconciled in less than five seconds only with a fresh typed notice, claim and idle state", async () => {
  let running = true;
  const f = fixture({ status: async () => (running ? "running" : "inactive") });
  f.notices.push({
    ...notice("other"),
    source: { ...notice("").source, senderSessionId: "sibling" },
  });
  f.notices.push({
    ...notice("progress"),
    source: { kind: "agent-message", senderSessionId: "child" },
  });
  f.notices.push(notice("new"));
  const start = Date.now();
  const waiting = f.wait(4500);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(f.recovered.length, 0);
  running = false;
  const result = await waiting;
  f.watch.end(done);
  assert.ok(Date.now() - start < 5000);
  assert.deepEqual(result.lastAssistantMessage, [text("verified")]);
  assert.deepEqual(f.recovered, [result]);
  assert.deepEqual(f.interrupts, []);
});
test("prior notices, ambiguous deliveries and changed run are not eligible for recovery", async () => {
  for (const extras of [[], [notice("first"), notice("second")]]) {
    const f = fixture();
    f.notices.push(...extras);
    await assert.rejects(f.wait(16), /待核对/);
    assert.deepEqual(f.recovered, []);
    assert.deepEqual(f.interrupts, []);
  }
  const f = fixture();
  const wait = f.wait();
  f.watch.start({ ...run, runId: "later" });
  await assert.rejects(wait, /运行已变化/);
  f.watch.end(done);
  assert.deepEqual(f.interrupts, []);
  const g = fixture();
  g.watch.end(done);
  await assert.rejects(g.watch.wait("never-claimed", g.control.signal), /消费/);
});
test("cancellation and scope loss do not await a hung catalog or interrupt another activation", async () => {
  let valid = true;
  const f = fixture({
    status: () => new Promise(() => {}),
    valid: () => valid,
  });
  f.notices.push(notice("new"));
  const wait = f.wait();
  valid = false;
  await assert.rejects(wait, /范围/);
  const g = fixture();
  const pending = g.wait();
  g.control.abort();
  await assert.rejects(pending, { name: "AbortError" });
  g.watch.end(done);
  assert.deepEqual(g.interrupts, []);
});
test("timeout only targets the consumed activation, retaining original and cleanup errors", async () => {
  const f = fixture({ status: async () => "running" });
  await assert.rejects(f.wait(18), /Timed out/);
  assert.deepEqual(f.interrupts, [owner]);
  const cause = Error("stale context");
  const broken = () => {
    throw cause;
  };
  const g = fixture({ status: async () => "running", interrupt: broken });
  for (const attempt of [
    () => g.wait(15),
    () => waitForChild(new Promise(() => {}), "child", broken, 5),
  ])
    await assert.rejects(
      attempt(),
      (e) => e.cause === cause && /Timed out.*cleanup failed/.test(e.message),
    );
});
