import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Config } from "../src/host/schema.ts";
import {
  DEFAULT_STALE_TIMEOUT_MS,
  DEFAULT_MESSAGE_STALENESS_TIMEOUT_MS,
  DEFAULT_SESSION_GONE_TIMEOUT_MS,
  TASK_CLEANUP_DELAY_MS,
  TASK_TTL_MS,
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
const { BackgroundLifecycle } = await import(
  "../src/host/background-lifecycle.ts"
);
hooks.deregister();
const first = { id: "task", parentSessionId: "owner", runId: "first" };
const second = { ...first, runId: "second" };
const base = 20000;
function setup(t, options = {}, overrides = {}) {
  const interrupted = [],
    warnings = [];
  const host = {
    config: () => options,
    status: () => "running",
    exists: async () => "exists",
    interrupt: (run, reason) => {
      interrupted.push([run.runId, reason]);
    },
    warn: (e) => warnings.push(e),
    ...overrides,
  };
  const c = new BackgroundLifecycle(host);
  t.after(() => c.close());
  return { c, host, interrupted, warnings };
}
test("use actual upstream constants and validation floors, with no parallel or depth settings", () => {
  assert.deepEqual(
    [
      DEFAULT_STALE_TIMEOUT_MS,
      DEFAULT_MESSAGE_STALENESS_TIMEOUT_MS,
      DEFAULT_SESSION_GONE_TIMEOUT_MS,
      TASK_CLEANUP_DELAY_MS,
      TASK_TTL_MS,
    ],
    [2700000, 3600000, 60000, 600000, 1800000],
  );
  for (const [key, min] of Object.entries({
    staleTimeoutMs: 60000,
    messageStalenessTimeoutMs: 60000,
    sessionGoneTimeoutMs: 10000,
    taskTtlMs: 300000,
    taskCleanupDelayMs: 60000,
  })) {
    assert.throws(() => Config({ backgroundTask: { [key]: min - 1 } }), key);
    assert.doesNotThrow(() => Config({ backgroundTask: { [key]: min } }));
  }
});
test("default timeouts distinguish no progress from loss of activity, never terminate on equality", async (t) => {
  const { c, interrupted } = setup(t);
  c.start(first, false, base);
  await c.poll(base + 3600000);
  assert.deepEqual(interrupted, []);
  await c.poll(base + 3600001);
  assert.match(interrupted[0][1], /messageStalenessTimeoutMs/);
  await c.poll(base + 3800000);
  assert.equal(interrupted.length, 1);
  c.start(second, false, base);
  c.observe("task", base + 9000);
  await c.poll(base + 2709000);
  assert.equal(interrupted.length, 1);
  await c.poll(base + 2709001);
  assert.match(interrupted[1][1], /backgroundTask.staleTimeoutMs/);
});
test("inactivity TTL is based on progress and excludes running sessions and team members", async (t) => {
  const { c, host, interrupted } = setup(t, { taskTtlMs: 300000 });
  c.start(first, false, base);
  c.observe("task", base + 50000);
  await c.poll(base + 360000);
  assert.deepEqual(interrupted, []);
  host.status = () => "idle";
  await c.poll(base + 350000);
  assert.deepEqual(interrupted, []);
  await c.poll(base + 350001);
  assert.match(interrupted[0][1], /taskTtlMs/);
  c.start(second, true, base);
  await c.poll(base + 5000000);
  assert.equal(interrupted.length, 1);
});
test("three missed polls plus confirmation are required for a gone session, cold records reset the counter", async (t) => {
  const { c, host, interrupted } = setup(
    t,
    { sessionGoneTimeoutMs: 10000 },
    { status: () => "missing" },
  );
  c.start(first, false, base);
  const verify = async (i) => c.poll(base + 12000 + i * 3000);
  await verify(0);
  await verify(1);
  await verify(2);
  host.exists = async () => "missing";
  await verify(3);
  await verify(4);
  assert.deepEqual(interrupted, []);
  await verify(5);
  assert.match(interrupted[0][1], /sessionGoneTimeoutMs/);
});
test("disabled owner or unavailable query prevents cancellation even if time has elapsed", async (t) => {
  const { c, host, interrupted } = setup(
    t,
    { sessionGoneTimeoutMs: 10000 },
    {
      status: () => "missing",
      exists: async () => {
        throw Error("offline");
      },
    },
  );
  c.start(first, false, base);
  for (let i = 0; i < 4; i++) await c.poll(base + 15000 + 3000 * i);
  await c.poll(base + 4000000);
  assert.deepEqual(interrupted, []);
  host.status = () => "foreign";
  await c.poll(base + 4100000);
  assert.equal(c.details("owner", "task"), undefined);
});
test("slow existence lookups cannot cancel a resumed run, new activity or a disposed host", async (t) => {
  for (const change of ["resume", "progress", "close", "status", "complete"]) {
    let finish;
    const { c, host, interrupted } = setup(
      t,
      { sessionGoneTimeoutMs: 10000 },
      {
        status: () => "missing",
        exists: () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      },
    );
    c.start(first, false, base);
    await c.poll(base + 40000);
    await c.poll(base + 43000);
    const poll = c.poll(base + 46000);
    assert.ok(finish);
    if (change === "resume") c.start(second, false, base + 46001);
    if (change === "progress") c.observe("task", base + 46001);
    if (change === "close") c.close();
    if (change === "status") host.status = () => "running";
    if (change === "complete")
      c.end({ ...first, stopReason: "completed" }, base + 46001);
    finish("missing");
    await poll;
    assert.deepEqual(interrupted, [], change);
  }
});
test("completion cache is scoped by parent and native run and expires at the chosen delay", async (t) => {
  const { c } = setup(t, { taskCleanupDelayMs: 60000 });
  c.start(first, false, base);
  c.start(second, false, base + 200);
  c.end({ ...first, stopReason: "error" }, base + 300);
  assert.equal(c.details("other", "task", base + 6000), undefined);
  assert.deepEqual(c.details("owner", "task", base + 6000), {
    elapsedMs: 5800,
  });
  c.end({ ...second, stopReason: "completed" }, base + 9000);
  await c.poll(base + 68999);
  assert.deepEqual(c.details("owner", "task"), { elapsedMs: 8800 });
  await c.poll(base + 69000);
  assert.equal(c.details("owner", "task"), undefined);
});
test("native reactivation invalidates an old run, switching off only releases this parent's clocks", async (t) => {
  const { c, interrupted } = setup(t);
  c.start(first, false, base);
  c.invalidate(first);
  assert.deepEqual(c.details("owner", "task", base + 10), { elapsedMs: 10 });
  c.invalidate(second);
  assert.equal(c.details("owner", "task"), undefined);
  c.start(second, false, base);
  c.start({ ...first, id: "sibling", parentSessionId: "other" }, false, base);
  c.detach("owner");
  assert.equal(c.details("owner", "task"), undefined);
  await c.poll(base + 3600001);
  assert.deepEqual(
    interrupted.map((x) => x[0]),
    ["first"],
  );
});
test("a failed native stop can be retried without clobbering a subsequent completion", async (t) => {
  const { c, host, interrupted, warnings } = setup(t);
  const stop = host.interrupt;
  host.interrupt = async () => {
    throw Error("busy");
  };
  c.start(first, false, base);
  await c.poll(base + 3600001);
  assert.equal(warnings[0].message, "busy");
  assert.equal(c.details("owner", "task").timeoutReason, undefined);
  host.interrupt = stop;
  await c.poll(base + 3603001);
  assert.equal(interrupted.length, 1);
  c.end({ ...first, stopReason: "completed" }, base + 3603002);
  assert.deepEqual(c.details("owner", "task"), { elapsedMs: 3603002 });
});
test("an in-flight existence check cannot stop a detached owner", async (t) => {
  let done;
  const { c, interrupted } = setup(
    t,
    { sessionGoneTimeoutMs: 10000 },
    {
      status: () => "missing",
      exists: () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    },
  );
  c.start(first, false, base);
  await c.poll(base + 12000);
  await c.poll(base + 15000);
  const p = c.poll(base + 18000);
  c.detach("owner");
  done("missing");
  await p;
  assert.deepEqual(interrupted, []);
});

// OmO task-poller: await abort and retry a rejected stop, even when
// the DSH catalog has already confirmed that the child is missing.
test("a missing child is only retired once its native stop succeeds", async (t) => {
  const { c, host, warnings, interrupted } = setup(
    t,
    { sessionGoneTimeoutMs: 10000 },
    { status: () => "missing", exists: async () => "missing" },
  );
  const stop = host.interrupt;
  host.interrupt = async () => {
    throw Error("stop rejected");
  };
  c.start(first, false, base);
  for (const ms of [12000, 15000, 18000]) await c.poll(base + ms);
  assert.equal(warnings[0].message, "stop rejected");
  assert.deepEqual(c.details("owner", "task", base + 19000), {
    elapsedMs: 19000,
  });
  host.interrupt = stop;
  await c.poll(base + 21000);
  assert.equal(interrupted.length, 1);
  assert.equal(c.details("owner", "task", base + 24000).elapsedMs, 21000);
});

test("stale siblings stop concurrently and a slow response cannot retire a resumed run", async (t) => {
  const { c, host, interrupted } = setup(t, {
    messageStalenessTimeoutMs: 60000,
  });
  const gate = Promise.withResolvers();
  const both = Promise.withResolvers();
  host.interrupt = (run) => {
    interrupted.push(run.id);
    if (interrupted.length === 2) both.resolve();
    return gate.promise;
  };
  c.start(first, false, base);
  c.start({ ...first, id: "sibling" }, false, base);
  let finished = false;
  const polling = c.poll(base + 61000).then(() => {
    finished = true;
  });
  try {
    await both.promise;
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(finished, false, "poll returned before native stops settled");
    c.start(second, false, base + 62000);
    await c.poll(base + 63000);
    assert.deepEqual(interrupted, ["task", "sibling"]);
  } finally {
    gate.resolve();
    await polling;
  }
  assert.deepEqual(c.details("owner", "task", base + 64000), {
    elapsedMs: 2000,
  });
});
