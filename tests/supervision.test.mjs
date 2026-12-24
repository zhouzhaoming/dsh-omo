import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ChildActivity,
  needsSupervision,
  supervisionResult,
  waitForChild,
} from "../src/host/supervision.ts";
test("category selection can opt in or override an automatically supervised model", () => {
  assert.equal(needsSupervision("MiniMax-v2"), true);
  assert.equal(needsSupervision("gemini-1", false), false);
  assert.equal(needsSupervision(undefined, true), true);
  assert.equal(needsSupervision(undefined), false);
});
test("activity and recent user input delay warnings, independent per child", () => {
  const a = new ChildActivity("explore", "one", 0),
    b = new ChildActivity("oracle", "two", 0);
  assert.equal(a.reminder("1", undefined, undefined, 119999), undefined);
  a.observe("tool/result", 120000);
  assert.equal(a.reminder("1", undefined, undefined, 121000), undefined);
  assert.match(b.reminder("2", undefined, undefined, 121000), /Task ID: 2/);
  assert.equal(a.reminder("1", undefined, 239000, 240000), undefined);
  assert.match(a.reminder("1", undefined, 239000, 242000), /Task ID: 1/);
  assert.equal(a.reminder("1", undefined, undefined, 541999), undefined);
  assert.match(a.reminder("1", undefined, undefined, 542000), /Task ID: 1/);
});
test("supervised failures and empty messages never get success banners", () => {
  for (const reason of ["aborted", "error"])
    assert.match(supervisionResult("model", reason, false), /FAILED/);
  assert.match(supervisionResult("model", "completed", true), /empty output/);
});
test("only timeouts release the waiting activation, once", async () => {
  let stops = 0;
  const stop = () => {
    stops++;
  };
  assert.equal(await waitForChild(Promise.resolve(3), "a", stop, 1), 3);
  await assert.rejects(
    waitForChild(Promise.reject(Error("native failure")), "b", stop, 2),
    /native failure/,
  );
  await assert.rejects(
    waitForChild(new Promise(() => {}), "c", stop, 12),
    /Session ID: c/,
  );
  assert.equal(stops, 1);
});
