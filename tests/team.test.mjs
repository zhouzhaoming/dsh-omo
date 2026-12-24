import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Config } from "../src/host/schema.ts";
import { resolveDelegation } from "../src/config.ts";
const shim =
  "data:text/javascript," +
  encodeURIComponent(
    "export const defineDomain=x=>x,domainTable=x=>x,defineTool=x=>x,ToolCallId=x=>x",
  );
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@deepseek-ai/dsh-"))
      return { shortCircuit: true, url: shim };
    const path = {
      "@dsh-omo/upstream": "../dist/upstream.js",
      "../config": "../src/config.ts",
      "./team-spec": "../src/host/team-spec.ts",
    }[spec];
    if (path)
      return { shortCircuit: true, url: new URL(path, import.meta.url).href };
    return next(spec, ctx);
  },
});
const { teamSpec, namedTeams } = await import("../src/host/team-spec.ts");
const { createTeams } = await import("../src/host/team.ts");
hooks.deregister();

const spec = {
  name: "QA Case",
  members: [
    { name: "Logic Review", subagent_type: "atlas", prompt: "Do the review." },
    {
      name: "Fix",
      category: "quick",
      prompt: "Fix the issue.",
      loadSkills: ["debugging"],
    },
  ],
};
const settings = { roles: {}, categories: {}, teamMode: {} };
test("DSH profile team definitions and upstream name, category and eligibility rules", () => {
  const cfg = Config({
    teamMode: {
      teams: [
        { name: "demo", members: [{ name: "code", subagentType: "atlas" }] },
      ],
    },
  }).teamMode.get();
  assert.equal(cfg.enabled, false);
  assert.equal(cfg.maxMembers, 8);
  assert.equal(cfg.messagePayloadMaxBytes, 32768);
  assert.equal(cfg.recipientUnreadMaxBytes, 262144);
  assert.throws(() => Config({ teamMode: { maxMembers: 9 } }));
  assert.throws(() => Config({ teamMode: { maxMemberTurns: 0 } }));
  const saved = namedTeams({ ...settings, teamMode: cfg })[0];
  assert.equal(
    teamSpec(saved.spec, "sisyphus", settings).members[1].role,
    "atlas",
  );
  const plan = teamSpec(JSON.stringify(spec), "sisyphus", settings);
  assert.equal(plan.name, "qa-case");
  assert.deepEqual(
    plan.members.map((m) => m.name),
    ["lead", "logic-review", "fix"],
  );
  assert.deepEqual(plan.members[2].loadSkills, ["debugging"]);
  assert.equal(plan.members[2].role, "sisyphus-junior");
  assert.throws(() => resolveDelegation(settings, "atlas"));
  for (const role of [
    "oracle",
    "explore",
    "librarian",
    "prometheus",
    "hephaestus",
    "custom",
    "constructor",
  ]) {
    assert.throws(() =>
      teamSpec(
        { name: "bad", members: [{ subagent_type: role }] },
        "sisyphus",
        settings,
      ),
    );
  }
  assert.throws(() =>
    teamSpec({ ...spec, teamAllowedPaths: ["src"] }, "sisyphus", settings),
  );
  assert.throws(
    () => teamSpec({ ...spec, name: "hyperplan" }, "sisyphus", settings),
    /Hyperplan/,
  );
  assert.throws(() =>
    teamSpec(spec, "sisyphus", {
      ...settings,
      categories: { quick: { disabled: true } },
    }),
  );
  assert.throws(() => teamSpec(spec, "prometheus", settings));
  for (const member of [
    { category: "quick", subagent_type: "atlas" },
    { prompt: "Pick anyone." },
    { category: "quick", prompt: "tiny" },
  ])
    assert.throws(() =>
      teamSpec({ name: "bad", members: [member] }, "sisyphus", settings),
    );
});
function host() {
  const records = new Map(),
    stopped = [],
    started = [],
    mail = [];
  const runs = {
    get: (key) => structuredClone(records.get(key)),
    put: async (k, v) => records.set(k, structuredClone(v)),
    delete: async (key) => records.delete(key),
  };
  let enabled = false;
  const service = {
    isEnabled: () => enabled,
    setEnabled: async (a, on) => {
      enabled = on;
    },
    listTasks: () => [],
  };
  const children = {
    rootOf: () => root,
    capacityOf: () => ({ running: 0, limit: 4 }),
    listDescendants: async () =>
      started.map((m) => ({
        kind: "child",
        parentId: "root",
        id: m.sessionId,
        activity: "running",
        name: m.address,
      })),
  };
  const cfg = structuredClone(settings);
  cfg.teamMode.enabled = true;
  const state = { cfg, records, started, stopped, mail, service, failure: 0 };
  const manager = createTeams(
    runs,
    children,
    () => cfg,
    (id) => stopped.push(id),
    (reason) => assert.fail(reason),
  );
  const tools = {
    execute: async ({ calls: [call] }) => {
      let result;
      if (call.name === "send_message") {
        mail.push(JSON.parse(call.arguments));
        result = { value: {} };
      } else {
        assert.equal(call.name, "subagent");
        assert.equal(manager.slot("unrelated", call.id), undefined);
        const slot = manager.slot("root", call.id);
        assert.equal(manager.slot("root", call.id), undefined);
        started.push(slot.member);
        result =
          state.failure === started.length
            ? { isError: true, error: { message: "mock denial" } }
            : { value: { session_id: slot.member.sessionId } };
      }
      return { results: [{ result }], additionalContexts: [] };
    },
  };
  const root = { id: "root", ctx: { tools } };
  const bind = (id = "root") =>
    manager.bind(
      id === root.id ? root : { id, ctx: { tools } },
      service,
      id === "root" ? "sisyphus" : "atlas",
      id === "root" ? undefined : root.id,
    );
  const invoke = async (name, args, id) => {
    const bound = bind(id);
    const tool = bound.tools.find((t) => t.name === name);
    assert.ok(tool, name);
    return JSON.parse(
      await tool.execute(args, {
        signal: new AbortController().signal,
        deferContext: () => {},
      }),
    );
  };
  return Object.assign(state, { manager, bind, invoke, root });
}
test("concurrent team setup and approval stay scoped to one owner and member", async () => {
  const h = host();
  const create = () => h.invoke("team_create", { inline_spec: spec });
  const [a, b] = await Promise.all([create(), create()]);
  const teamRunId = a.teamRunId;
  assert.equal(b.teamRunId, teamRunId);
  assert.equal(h.started.length, 2);
  assert.equal(h.bind("outsider").enabled(), false);
  await assert.rejects(h.invoke("team_status", { teamRunId }, "outsider"));
  const ask = () =>
    h.invoke("team_shutdown_request", { teamRunId, targetMemberName: "fix" });
  await Promise.all([ask(), ask()]);
  assert.equal(h.mail.length, 1);
  const decision = { teamRunId, memberName: "fix" };
  await assert.rejects(
    h.invoke("team_approve_shutdown", decision, h.started[0].sessionId),
    /targeted/,
  );
  await h.invoke("team_approve_shutdown", decision, h.started[1].sessionId);
  assert.equal(h.mail[1].agent, "lead");
  await assert.rejects(
    h.invoke("team_reject_shutdown", { ...decision, reason: "late" }),
    /already recorded/,
  );
  await assert.rejects(
    h.invoke("team_delete", { teamRunId: "other", force: true }),
  );
  assert.deepEqual(h.stopped, []);
  await h.invoke("team_delete", { teamRunId, force: true });
  assert.deepEqual(
    h.stopped,
    h.started.map((m) => m.sessionId),
  );
  assert.equal(h.service.isEnabled(), false);
  await assert.rejects(h.invoke("team_status", { teamRunId }));
});
test("partial failure rolls back native team selection and releases reserved sessions", async () => {
  const h = host();
  h.failure = 2;
  await assert.rejects(
    h.invoke("team_create", { inline_spec: spec }),
    /mock denial/,
  );
  assert.equal(h.records.size, 0);
  assert.equal(h.service.isEnabled(), false);
  assert.ok(h.stopped.includes(h.started[0].sessionId));
  await h.service.setEnabled(h.root, true);
  const { teamRunId } = await h.invoke("team_create", { inline_spec: spec });
  await h.manager.release(h.root, h.service);
  assert.equal(h.service.isEnabled(), true);
  await assert.rejects(h.invoke("team_status", { teamRunId }));
});
test("team creation observes the configured deadline between native admissions", async () => {
  const h = host();
  h.cfg.teamMode.maxWallClockMinutes = 1;
  const now = Date.now;
  const execute = h.root.ctx.tools.execute;
  h.root.ctx.tools.execute = async (input) => {
    const result = await execute(input);
    Date.now = () => now() + 61000;
    return result;
  };
  try {
    await assert.rejects(
      h.invoke("team_create", { inline_spec: spec }),
      /maxWallClockMinutes/,
    );
    assert.equal(h.started.length, 1);
    assert.equal(h.records.size, 0);
    assert.equal(h.service.isEnabled(), false);
  } finally {
    Date.now = now;
  }
});
