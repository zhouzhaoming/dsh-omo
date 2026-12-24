import assert from "node:assert/strict";
import test from "node:test";
import {
  PlanBinding,
  selectedPlan,
  activeGoal,
} from "../src/host/native-modes.ts";
import { goalStrategy, planStrategy } from "../src/mode-prompts.ts";
import { promptRenderer } from "../src/host/prompt-content.ts";
import * as api from "../dist/upstream.js";

test("DSH controller's pending target takes precedence at the step boundary", () => {
  assert.equal(selectedPlan(), false);
  assert.equal(selectedPlan({ active: true }), true);
  assert.equal(selectedPlan({ active: false, pending: true }), true);
  assert.equal(selectedPlan({ active: true, pending: false }), false);
});

function simulation(status = "idle") {
  const agent = { status };
  const goal = {
    id: "first",
    revision: 1,
    phase: "active",
    activation: "armed",
  };
  const calls = [];
  const goals = {
    get: () => ({ ...goal }),
    pause: (_, ref) => {
      assert.equal(status, "idle");
      assert.equal(ref.revision, goal.revision);
      calls.push("pause");
      return Object.assign(goal, {
        phase: "paused",
        activation: "disarmed",
        revision: goal.revision + 1,
      });
    },
    disarm: () => {
      calls.push("disarm");
      return Object.assign(goal, { activation: "disarmed" });
    },
    resume: (_, ref) => {
      assert.deepEqual(ref, { id: goal.id, revision: goal.revision });
      calls.push("resume");
      return Object.assign(goal, { phase: "active", activation: "armed" });
    },
  };
  return { agent, goal, calls, goals, plan: new PlanBinding() };
}

test("only an approved Plan may resume the exact Goal held for review, once", () => {
  for (const status of ["idle", "running"]) {
    const { goals, goal, agent, calls, plan } = simulation(status);
    plan.hold(goals, agent);
    plan.hold(goals, agent);
    assert.equal(activeGoal(goal), false);
    assert.equal(plan.canResume(goal), false);
    plan.approved = true;
    assert.ok(plan.canResume(goal));
    plan.release(goals, agent);
    plan.release(goals, agent);
    assert.ok(activeGoal(goal));
    assert.deepEqual(calls, [status === "idle" ? "pause" : "disarm", "resume"]);
  }
});

test("manual exit, replacement, edit, clear, prior pause and reload never restart a Goal", () => {
  for (const change of [
    "exit",
    "replace",
    "edit",
    "clear",
    "paused",
    "reload",
    "complete",
  ]) {
    const { goals, goal, agent, calls, plan } = simulation();
    if (change === "paused")
      Object.assign(goal, { phase: "paused", activation: "disarmed" });
    if (change === "reload") goal.activation = "disarmed";
    plan.hold(goals, agent);
    if (change === "replace") goal.id = "new";
    if (change === "edit") goal.revision++;
    if (change === "complete") goal.phase = "complete";
    if (change === "clear") goals.get = () => undefined;
    plan.approved = change !== "exit";
    plan.release(goals, agent);
    assert.equal(calls.includes("resume"), false, change);
  }
});

test("mode templates adapt host commands and keep user-defined goal roles distinct", () => {
  const planner = api.rolePrompt("prometheus", "qa/fixture");
  assert.ok(planner.endsWith(planStrategy.source));
  assert.doesNotMatch(planner, /\.omo\/plans|\/ulw-execute|ulw-plan/);
  const input = {
    role: "goal",
    current: { provider: "qa", model: "fixture" },
    settings: {
      roles: { goal: { prompt: "custom" } },
      categories: {},
      promptVariables: { key: "ok" },
    },
    tools: [],
    skills: [],
    categories: [],
    available: [],
    board: false,
  };
  const render = promptRenderer(input, api).render;
  assert.equal(
    render("{{omo.default}} {{role.id}} {{model.full}} {{var.key}}", "goal"),
    goalStrategy.source + " goal qa/fixture ok",
  );
  assert.equal(
    render("{{omo.default}}", "role"),
    api.rolePrompt("goal", "qa/fixture"),
  );
});
