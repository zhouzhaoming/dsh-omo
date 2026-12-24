import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Config } from "../src/host/schema.ts";
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    // The CLI supplies this string brand at runtime. Keep the transport tests
    // independent of the Cordis host, which is exercised by native-extensions.ps1.
    if (spec === "@deepseek-ai/dsh-llm")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const ToolCallId = value => value",
      };
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    return next(spec, ctx);
  },
});
const { bindGateway, gatewayCommand, resolveHook } =
  await import("../src/host/gateway.ts");
hooks.deregister();
const hook = { gateway: "qa", instruction: "QA {{event}}" };
const settings = (gw, events = { "session-start": hook }) =>
  Config({
    openClaw: { enabled: true, hooks: events, gateways: { qa: gw } },
  }).openClaw.get();
const agent = { id: "session-1", session: { header: { cwd: "/work/test" } } };
test("event and gateway resolution follows upstream aliases, never inherited keys", () => {
  assert.equal(
    resolveHook(Config({}).openClaw.get(), "session.created"),
    undefined,
  );
  const cfg = settings(
    { url: "http://localhost:8888" },
    {
      "session.created": { ...hook, enabled: false },
      "session-start": hook,
      "session-end": hook,
    },
  );
  assert.equal(resolveHook(cfg, "session.created").event, "session-start");
  assert.equal(resolveHook(cfg, "session.deleted").event, "session-end");
  assert.equal(
    resolveHook({ ...cfg, enabled: false }, "session.created"),
    undefined,
  );
  assert.equal(
    resolveHook(
      settings(
        { url: "https://example.invalid" },
        { "session-start": { ...hook, gateway: "constructor" } },
      ),
      "session.created",
    ),
    undefined,
  );
});
test("command executables are literal and template arguments are quoted as a single value", () => {
  const args = ["node", "hook.cjs", "{{instruction}}"];
  const vars = { instruction: "don't; $name" };
  assert.equal(
    gatewayCommand(args, vars, "pwsh"),
    "& 'node' 'hook.cjs' 'don''t; $name'",
  );
  assert.equal(
    gatewayCommand(args, vars, "bash"),
    "'node' 'hook.cjs' 'don'\\''t; $name'",
  );
  for (const item of ["a\nb", "a\u2019b", "a\0b"])
    assert.throws(() =>
      gatewayCommand(["demo", "{{env}}"], { env: item }, "pwsh"),
    );
  assert.throws(() => gatewayCommand(["{{event}}"], { event: "node" }, "pwsh"));
});
test("HTTP refuses nonlocal plaintext and credential URLs before fetch, with redacted failures", async (t) => {
  const network = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected network access");
  });
  const log = [];
  for (const url of [
    "http://example.invalid",
    "https://user:private@example.invalid",
    "file:///qa",
  ]) {
    const client = bindGateway(
      () => settings({ url }),
      (v) => log.push(v),
    );
    await client.send(agent, "session.created");
    await client.close();
  }
  assert.equal(network.mock.callCount(), 0);
  assert.deepEqual(log, Array(3).fill("OMO OpenClaw session.created failed"));
});
test("HTTP timeout and unloading cancel pending calls, never follow redirects or include hidden session fields", async (t) => {
  const calls = [],
    log = [];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    calls.push(opts);
    return new Promise((_, reject) =>
      opts.signal.addEventListener("abort", () => reject(new Error("hidden")), {
        once: true,
      }),
    );
  });
  const cfg = settings({ url: "http://localhost:9999", timeout: 100 });
  const keeper = setTimeout(() => {}, 1000);
  try {
    const client = bindGateway(
      () => cfg,
      (v) => log.push(v),
    );
    await client.send(
      { ...agent, prompt: "PRIVATE_PROMPT" },
      "session.created",
    );
    assert.deepEqual(log, ["OMO OpenClaw session.created timeout"]);
    const pending = client.send(agent, "session.created");
    await client.close();
    await pending;
    await client.send(agent, "session.created");
    assert.equal(calls.length, 2);
    assert.equal(log.length, 1);
    for (const req of calls) {
      assert.equal(req.redirect, "error");
      assert.ok(req.signal.aborted);
      assert.ok(!req.body.includes("PRIVATE_PROMPT"));
    }
  } finally {
    clearTimeout(keeper);
  }
});
test("nonzero status, tool denial and cancelled turns cannot be mistaken for successful commands", async () => {
  const log = [],
    cfg = settings({ type: "command", command: ["qa", "{{event}}"] });
  const client = bindGateway(
    () => cfg,
    (v) => log.push(v),
  );
  let attempts = 0;
  const caller = {
    ...agent,
    ctx: {
      tools: {
        execute: async ({ agent: owner, calls }) => {
          assert.equal(owner.id, agent.id);
          assert.equal(calls.length, 1);
          const result = [
            { isError: true },
            { isError: false, value: { kind: "foreground", exitCode: 4 } },
            { isError: false, value: { kind: "foreground", exitCode: 0 } },
          ][attempts++];
          return { results: [{ result }] };
        },
      },
    },
  };
  for (let i = 0; i < 3; i++) await client.send(caller, "session.created");
  await client.send(caller, "session.created", AbortSignal.abort());
  assert.equal(attempts, 3);
  assert.deepEqual(log, Array(2).fill("OMO OpenClaw session.created failed"));
  await client.close();
});
