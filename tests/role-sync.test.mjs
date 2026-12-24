import assert from "node:assert/strict";
import test from "node:test";
import { syncReader, connectionError } from "../src/client/role-sync.ts";

const failed = new Error("client api: commands/list failed: Failed to fetch");

test("only transport errors trigger automatic retries", () => {
  for (const message of [
    failed,
    "settings/describe has no active Connection",
    "Load failed",
    "NetworkError when attempting to fetch resource.",
    "HTTP 503",
  ])
    assert.equal(connectionError(message), true);
  for (const message of [
    "HTTP 401",
    "HTTP 403",
    "unknown role",
    "需要绑定模型",
  ])
    assert.equal(connectionError(message), false);
});

test("disconnects back off three times and recover on the next connection signal", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let attempts = 0,
    offline = true;
  const values = [],
    states = [];
  const sync = syncReader(
    async () => {
      attempts++;
      if (offline) throw failed;
      return "atlas";
    },
    (v) => values.push(v),
    (s) => states.push(s),
  );
  sync.refresh();
  await Promise.resolve();
  for (const delay of [400, 1200, 3000, 30000]) {
    t.mock.timers.tick(delay);
    await Promise.resolve();
  }
  assert.equal(attempts, 4);
  assert.deepEqual(values, []);
  assert.equal(states.at(-1), "failed");
  offline = false;
  sync.recover();
  await Promise.resolve();
  assert.deepEqual(values, ["atlas"]);
  assert.equal(states.at(-1), "ready");
  sync.recover();
  assert.equal(attempts, 5);
});

test("reset and disposal ignore outdated successes, errors and scheduled retries", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const requests = [],
    results = [],
    states = [];
  const sync = syncReader(
    () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    (value) => results.push(value),
    (s) => states.push(s),
  );
  sync.refresh();
  sync.refresh();
  sync.refresh();
  requests[2].resolve("atlas");
  requests[1].resolve("off");
  requests[0].reject(failed);
  await Promise.resolve();
  assert.deepEqual(results, ["atlas"]);
  assert.deepEqual(states, ["ready"]);
  sync.refresh();
  requests[3].reject(failed);
  await Promise.resolve();
  sync.invalidate();
  t.mock.timers.tick(20000);
  assert.equal(requests.length, 4);
  assert.deepEqual(states, ["ready", "retrying"]);
});

test("a stalled read cannot overwrite the next successful reply", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const values = [],
    states = [];
  let finish;
  const sync = syncReader(
    () =>
      finish
        ? Promise.resolve("off")
        : new Promise((resolve) => {
            finish = resolve;
          }),
    (value) => values.push(value),
    (state) => states.push(state),
  );
  sync.refresh();
  t.mock.timers.tick(10000);
  t.mock.timers.tick(400);
  await Promise.resolve();
  finish("sisyphus");
  await Promise.resolve();
  assert.deepEqual(values, ["off"]);
  assert.deepEqual(states, ["retrying", "ready"]);
});
