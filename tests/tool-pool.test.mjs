import assert from "node:assert/strict";
import test from "node:test";
import { scopedTools } from "../src/host/tool-pool.ts";
import { trimToolsToCap } from "../dist/upstream.js";
test("native tools remain while temporary team registrations recalculate the OmO cap", () => {
  const registered = new Set(["read", "write"]);
  const pool = scopedTools(
    ({ name }) => {
      registered.add(name);
      return () => registered.delete(name);
    },
    2,
    trimToolsToCap,
  );
  pool.add({ name: "session_info" });
  pool.add({ name: "subagent" });
  pool.add({ name: "background_output" });
  pool.mount();
  assert.deepEqual(
    [...registered],
    ["read", "write", "subagent", "background_output"],
  );
  const off = pool.add({ name: "team_create" });
  assert.deepEqual(
    [...registered],
    ["read", "write", "subagent", "team_create"],
  );
  off();
  assert.deepEqual(
    [...registered],
    ["read", "write", "subagent", "background_output"],
  );
  pool.dispose();
  off();
  assert.deepEqual([...registered], ["read", "write"]);
});
test("failed tool registration releases already mounted declarations", () => {
  let count = 0;
  const pool = scopedTools(
    ({ name }) => {
      if (name === "fail") throw Error("failed to register");
      count++;
      return () => count--;
    },
    undefined,
    trimToolsToCap,
  );
  pool.add({ name: "first" });
  pool.add({ name: "fail" });
  assert.throws(() => pool.mount(), /failed/);
  assert.equal(count, 0);
});
