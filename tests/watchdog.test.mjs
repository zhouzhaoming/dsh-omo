import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { Config } from "../src/host/schema.ts";
import {
  fallbackMode,
  watchSilence,
  modelErrorName,
  routeId,
} from "../src/host/watchdog.ts";
import { shouldRetryError } from "../dist/upstream.js";
const done = { type: "finish", reason: { kind: "stop" } };
const progress = { type: "text-delta", index: 0, text: "progress" };
const collect = async (stream) => Array.fromAsync(stream);
test("fallback precedence, explicit OFF, upstream retry classifier and route normalization", () => {
  const options = { runtimeFallback: true, modelFallback: true };
  assert.equal(fallbackMode({}), "off");
  assert.equal(fallbackMode(options), "runtime");
  assert.equal(
    fallbackMode({ ...options, disabledHooks: ["runtime-fallback"] }),
    "model",
  );
  assert.equal(
    fallbackMode({
      ...options,
      disabledHooks: ["runtime-fallback", "model-fallback"],
    }),
    "off",
  );
  assert.equal(
    routeId({ provider: "A", model: "T.1" }),
    routeId({ provider: "a", model: "t-1" }),
  );
  for (const statusCode of [429, 503, 529])
    assert.ok(shouldRetryError({ statusCode }));
  for (const code of ["TIMEOUT", "ABORTED", "CONTEXT_WINDOW_EXCEEDED"])
    assert.equal(
      shouldRetryError({ name: modelErrorName(code), message: "rate limit" }),
      false,
    );
  for (const code of [
    "RATE_LIMIT",
    "MODEL_NOT_FOUND",
    "AUTHENTICATION",
    "TRANSPORT",
  ])
    assert.equal(shouldRetryError({ name: modelErrorName(code) }), true);
  const config = Config({});
  assert.equal(config.runtimeFallback.get(), false);
  assert.equal(config.modelFallback.get(), false);
  assert.equal(config.fallbackTimeoutSeconds.get(), 30);
  assert.equal(config.firstPromptTimeoutSeconds.get(), 300);
  assert.equal(config.notifyOnFallback.get(), true);
  assert.throws(() => Config({ fallbackTimeoutSeconds: -1 }));
});
test("an aborted operation or an already-finished request never triggers a timeout", async () => {
  for (const abort of [true, false]) {
    const ctrl = new AbortController();
    const input = async function* () {
      yield progress;
      if (abort) {
        ctrl.abort({ kind: "user" });
        await delay(75);
      }
      yield done;
    };
    let fired = 0;
    const result = await collect(
      watchSilence(
        input(),
        ctrl.signal,
        { first: 0.03, subsequent: 0.03 },
        async () => {
          fired++;
        },
        assert.fail,
      ),
    );
    await delay(50);
    assert.deepEqual(result, [progress, done]);
    assert.equal(fired, 0);
  }
});
test("slow progress invalidates a pending timeout and a disabled watchdog never fires", async () => {
  const ctrl = new AbortController();
  const input = async function* () {
    await delay(80);
    yield progress;
    await delay(90);
    yield done;
  };
  const triggers = [];
  await collect(
    watchSilence(
      input(),
      ctrl.signal,
      { first: 0.02, subsequent: 0 },
      async (valid) => {
        triggers.push(valid);
      },
      assert.fail,
    ),
  );
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0](), false);
});
test("silent first prompts and stalled streams are independent", async () => {
  const ctrl = new AbortController();
  const input = async function* () {
    await delay(50);
    yield progress;
    await delay(70);
    yield done;
  };
  let fired = 0;
  await collect(
    watchSilence(
      input(),
      ctrl.signal,
      { first: 0, subsequent: 0.02 },
      async (valid) => {
        if (valid()) fired++;
      },
      assert.fail,
    ),
  );
  assert.equal(fired, 1);
});
