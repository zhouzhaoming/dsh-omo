import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { Config } from "../src/host/schema.ts";
import { toolPermission } from "../src/host/permissions.ts";

// Only the DSL wrappers are test doubles here. The mounted DSH implementations,
// including its authorization pipeline, are exercised by native-extensions.ps1.
const shim =
  "data:text/javascript," +
  encodeURIComponent(
    "export const defineTool=x=>x,createUserMessage=x=>x,ToolCallId=x=>x",
  );
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    if (spec === "./monitor-stream")
      return {
        shortCircuit: true,
        url: new URL("../src/host/monitor-stream.ts", import.meta.url).href,
      };
    if (spec === "@deepseek-ai/dsh-tools" || spec === "@deepseek-ai/dsh-llm")
      return { shortCircuit: true, url: shim };
    return next(spec, ctx);
  },
});
const { MonitorStream, monitorOptions, allowedMonitorCommand, compileFilter } =
  await import("../src/host/monitor-stream.ts");
const { bindMonitors } = await import("../src/host/monitor.ts");
hooks.deregister();
function stream(custom = {}, pattern) {
  const opts = monitorOptions(custom),
    batches = [];
  const handle = {
    id: "pwsh-1",
    label: "watch",
    status: "running",
    mode: "live_safe",
  };
  const pipe = new MonitorStream(
    handle,
    opts,
    compileFilter(pattern, opts),
    (text, meta) => batches.push({ text, meta }),
  );
  let next = 0;
  const send = (text, channel = "stdout", lossy = false) =>
    pipe.read({ next: ++next, lossy, chunks: [{ channel, text }] });
  return { pipe, batches, send };
}
test("monitor schema disables by default, caps counts and honors an explicit empty command list", () => {
  const defaults = Config({ monitor: {} }).monitor.get();
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.liveModeEnabled, false);
  assert.equal(defaults.allowedCommands ?? null, null);
  for (const [key, value] of Object.entries(monitorOptions({})))
    assert.equal(defaults[key], value, key);
  assert.throws(() => Config({ monitor: { maxMonitorsPerSession: 17 } }));
  assert.throws(() => Config({ monitor: { lineMaxBytes: 100 } }));
  assert.throws(() => Config({ monitor: { flushIntervalMs: 10 } }));
  assert.deepEqual(
    Config({ monitor: { allowedCommands: [] } }).monitor.get().allowedCommands,
    [],
  );
  assert.ok(!allowedMonitorCommand("Get-ChildItem", []));
  assert.ok(allowedMonitorCommand("git status", ["git"]));
  for (const s of [
    "git status; whoami",
    "git status | cat",
    "git $(whoami)",
    "git status\nwhoami",
    "git status && echo x",
  ])
    assert.ok(!allowedMonitorCommand(s, ["git"]));
  assert.equal(
    toolPermission({ bash: "deny" }, "monitor_start", {
      command: "git status",
    }),
    "deny",
  );
  assert.equal(
    toolPermission({ bash: { "git *": "ask" } }, "monitor_start", {
      command: "git status",
    }),
    "ask",
  );
});
test("monitor streaming uses separate decoders, preserves sequence and reports native data gaps", () => {
  const { send, batches, pipe } = stream(
    { batchMaxLines: 2, lineMaxBytes: 256 },
    "^PASS[0-9]+",
  );
  send("PA");
  send("PASS2\r\n", "stderr");
  send("SS3\n");
  send("FAIL\n");
  send("PASS4");
  send("5\n", "stdout", true);
  send("\u001B[31mPASS6\u001B[0m\n");
  send("a".repeat(300) + "\n");
  send("abc\0binary\n");
  send("final");
  pipe.finish("exited", 0);
  const all = pipe.query({ stream: "all" });
  assert.equal(all.native_output_loss, true);
  assert.deepEqual(
    all.lines.map((l) => l.text),
    ["PASS2", "PASS3", "FAIL", "5", "PASS6", "a".repeat(256), "", "final"],
  );
  assert.ok(all.lines[5].truncated);
  assert.equal(all.lines[0].stream, "stderr");
  assert.deepEqual(
    pipe
      .query({ stream: "matched", since_sequence: 2, limit: 1 })
      .lines.map((l) => l.text),
    ["PASS6"],
  );
  assert.deepEqual(
    batches.map((b) => b.meta.lines.map((l) => l.seq)),
    [[1, 2], [5]],
  );
  assert.match(batches[1].text, /Status: exited \(code=0\)/);
  assert.ok(
    batches.every(
      (b) =>
        b.text.includes("untrusted_observation") && !b.text.includes("FAIL"),
    ),
  );
});
test("monitor byte, line and time thresholds are independent, timers cancel on disposal", async () => {
  const { pipe, send, batches } = stream({
    batchMaxBytes: 1024,
    batchMaxLines: 4,
    flushIntervalMs: 250,
  });
  send("a".repeat(1023) + "\n");
  assert.equal(batches.length, 0);
  send("b\n");
  assert.equal(batches.length, 1);
  send("x\ny\nz\na\n");
  assert.equal(batches.length, 2);
  send("delayed\n");
  await delay(340);
  assert.equal(batches.length, 3);
  send("disposed\n");
  pipe.dispose();
  await delay(320);
  assert.equal(batches.length, 3);
});
test("monitor filters reject invalid and excessive expressions, ring windows are independent", () => {
  for (const pattern of ["(", "(a+)+", "x".repeat(513)])
    assert.throws(() => compileFilter(pattern, monitorOptions({})));
  const { pipe, send } = stream({ ringMaxLines: 1 }, "^OK");
  send("OK A\nBAD B\nBAD C\nOK D\n");
  const r = pipe.query({ stream: "all" });
  assert.deepEqual(
    r.lines.map((l) => l.seq),
    [3, 4],
  );
  assert.equal(r.counters.droppedMatched, 1);
  assert.equal(r.counters.droppedUnmatched, 1);
  pipe.dispose();
});
function bind(owner, owners = new Map(), options = {}) {
  const queued = [],
    killed = [],
    steps = [];
  let notify;
  const store = new Map();
  const jobs = {
    events: {
      subscribe(_filter, listener) {
        notify = listener;
        return () => {
          notify = null;
        };
      },
    },
    get(id, session) {
      assert.equal(session, owner);
      return store.get(id);
    },
    readAt(id, _from, session) {
      assert.equal(session, owner);
      return store.get(id).output;
    },
    wait() {
      return new Promise(() => {});
    },
    kill(id, session, why) {
      assert.equal(session, owner);
      killed.push([id, why]);
      return "requested";
    },
  };
  const agent = {
    id: owner,
    status: "running",
    ctx: {
      tools: {
        async execute(input) {
          steps.push(input);
          const call = input.calls[0],
            args = JSON.parse(call.arguments);
          assert.equal(call.name, "pwsh");
          assert.equal(args.run_in_background, true);
          const id = owner + "-" + steps.length;
          store.set(id, {
            id,
            owner,
            kind: "pwsh",
            label: args.command,
            startedAt: Date.now(),
            status: "running",
            output: { chunks: [], next: 0, lossy: false },
          });
          return {
            additionalContexts: [],
            results: [
              {
                result: {
                  isError: false,
                  value: { kind: "background", jobId: id },
                },
              },
            ],
          };
        },
      },
    },
    inject: (m) => queued.push(["inject", m]),
    steer: (m) => queued.push(["steer", m]),
  };
  const scope = bindMonitors(
    agent,
    jobs,
    "pwsh",
    { enabled: true, batchMaxLines: 1, ...options },
    owners,
    (e) => assert.fail(e),
  );
  const call = (name, args = {}) =>
    scope.tools
      .find((t) => t.name === "monitor_" + name)
      .execute(args, {
        agent,
        signal: new AbortController().signal,
        toolStep: "fixed",
      });
  function line(id, text) {
    const job = store.get(id);
    job.output = {
      chunks: [{ text: text + "\n" }],
      next: job.output.next + 1,
      lossy: false,
    };
    notify({ type: "output", id });
  }
  return {
    call,
    scope,
    agent,
    queued,
    killed,
    steps,
    line,
    store,
    finish(id) {
      const job = store.get(id);
      job.status = "completed";
      notify({ type: "settled", job });
    },
  };
}
test("two owners cannot read or stop each other's monitor; teardown kills only owned work", async () => {
  const owners = new Map(),
    one = bind("A", owners),
    two = bind("B", owners);
  await one.call("start", { command: "echo hidden" });
  assert.equal(one.steps[0].toolStep, "fixed");
  assert.equal(
    JSON.parse(await two.call("output", { monitor_id: "A-1" })).error,
    "not_found",
  );
  assert.equal(
    JSON.parse(await two.call("stop", { monitor_id: "A-1" })).status,
    "denied",
  );
  assert.deepEqual(JSON.parse(await two.call("list")), { monitors: [] });
  assert.deepEqual(two.killed, []);
  assert.deepEqual(one.killed, []);
  one.scope.dispose();
  two.scope.dispose();
  assert.deepEqual(one.killed, [["A-1", "OMO disabled"]]);
  assert.equal(owners.size, 0);
});
test("idle batches defer, safe live batches enter at a step boundary, one terminal wake", async () => {
  const a = bind("A"),
    b = bind("B", new Map(), { liveModeEnabled: true });
  for (const x of [a, b]) {
    await x.call("start", { command: "echo hi", mode: "live_safe" });
    x.line(x.agent.id + "-1", "hi");
  }
  await delay(0);
  assert.equal(a.queued.length, 0);
  assert.equal(b.queued[0][0], "inject");
  assert.match(a.scope.status(), /1 matched/);
  a.agent.status = "idle";
  a.scope.idle();
  await delay(0);
  a.finish("A-1");
  a.finish("A-1");
  await delay(0);
  assert.deepEqual(
    a.queued.map((r) => r[0]),
    ["inject", "steer"],
  );
  assert.equal(a.scope.status(), "");
  assert.equal(a.killed.length, 0);
  a.scope.dispose();
  b.scope.dispose();
});
test("concurrent starts reserve capacity before dispatch and a stopped slot can be reused", async () => {
  const a = bind("A", new Map(), { maxMonitorsPerSession: 1 });
  const batch = await Promise.allSettled([
    a.call("start", { command: "one" }),
    a.call("start", { command: "two" }),
  ]);
  assert.deepEqual(
    batch.map((item) => item.status),
    ["fulfilled", "rejected"],
  );
  await a.call("stop", { monitor_id: "A-1" });
  await a.call("start", { command: "three" });
  a.finish("A-2");
  await delay(0);
  assert.equal(
    JSON.parse(await a.call("list", { include_exited: true })).monitors.length,
    1,
  );
  a.scope.dispose();
});
