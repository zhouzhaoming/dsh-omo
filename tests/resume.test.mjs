import { test } from "node:test";
import assert from "node:assert/strict";
import { ChildResumeGate } from "../src/host/child-resume.ts";
test("a child is reserved before the asynchronous descendant lookup", async () => {
  const gate = new ChildResumeGate(),
    hold = Promise.withResolvers();
  let lookups = 0;
  const send = async () => {
    lookups++;
    await hold.promise;
    return 42;
  };
  const attempt = gate.run("one", "first", {}, send);
  await assert.rejects(gate.run("one", "second", {}, send), /正在续接/);
  assert.equal(lookups, 1);
  assert.equal(await gate.run("other", "first", {}, async () => 8), 8);
  hold.resolve();
  assert.equal(await attempt, 42);
});
test("background delivery remains unique for a tool step, not for the whole session", async () => {
  const gate = new ChildResumeGate(),
    step = {};
  const send = async () => true;
  assert.equal(await gate.run("a", "one", step, send), true);
  await assert.rejects(gate.run("a", "one", step, send), /相同/);
  await gate.run("a", "two", step, send);
  await gate.run("b", "one", step, send);
  await gate.run("a", "one", {}, send);
});
test("lookup errors, cancellations and delivery errors release reservations", async () => {
  const gate = new ChildResumeGate();
  for (const error of ["lookup", "abort", "delivery"]) {
    await assert.rejects(
      gate.run("a", "retry", {}, async () => {
        throw Error(error);
      }),
      new RegExp(error),
    );
    assert.equal(await gate.run("a", "retry", undefined, async () => 42), 42);
  }
});
