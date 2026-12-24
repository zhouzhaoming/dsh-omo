import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeRole,
  auxiliaryRoles,
  resolveDelegation,
} from "../src/config.ts";
import { Config } from "../src/host/schema.ts";
import { buildTaskPrompt, rolePrompt, sisyphusGpt } from "../dist/upstream.js";
const base = Object.fromEntries(
  Object.entries(Config({})).map(([name, entry]) => [name, entry.get()]),
);
test("task instructions reflect DSH board availability, without mutating role templates", () => {
  assert.equal(base.taskSystem, false);
  for (const [id, model] of [
    ["sisyphus", "demo/omo-fixture"],
    ["sisyphus-junior", "demo/omo-fixture"],
    ["hephaestus", "openai/gpt-5.5"],
  ]) {
    const prompt = (enabled) =>
      rolePrompt(id, model, [], [], [], [], undefined, false, enabled);
    assert.notEqual(prompt(true), prompt(false), id);
    assert.equal(prompt(undefined), prompt(false));
  }
});
test("plan is an explicit alias, only for enabled planners, never a recursive main-agent shortcut", () => {
  assert.equal(resolveDelegation(base, "plan").role, "prometheus");
  assert.throws(() => resolveDelegation(base, "prometheus"));
  assert.throws(() => resolveDelegation(base, "plan", "quick"));
  for (const planning of [{ enabled: false }, { replacePlan: false }]) {
    const s = { ...base, planning };
    assert.ok(!auxiliaryRoles(s).includes("plan"));
    assert.throws(() => resolveDelegation(s, "plan"));
    assert.equal(activeRole(s, "prometheus"), planning.enabled !== false);
  }
  const user = { ...base, roles: { plan: { prompt: "custom" } } };
  assert.equal(resolveDelegation(user, "plan").role, "plan");
  assert.equal(auxiliaryRoles(user).filter((r) => r === "plan").length, 1);
  user.roles.plan.disabled = true;
  assert.throws(() => resolveDelegation(user, "plan"));
});
test("the original TDD line only affects delegated plan requests", () => {
  const p = buildTaskPrompt("QA", "plan", false);
  assert.ok(p.startsWith("QA"));
  assert.match(p, /clear atomic commit strategy/);
  assert.equal(
    buildTaskPrompt("QA", "plan"),
    p + "\n- Use TDD-oriented planning.",
  );
  assert.equal(buildTaskPrompt("QA", "oracle"), "QA");
});
test("upstream GPT-family selection distinguishes legacy and native models", () => {
  assert.ok(sisyphusGpt("test", "gpt-5.2").redirect);
  assert.equal(sisyphusGpt("test", "gpt-5.5").variant, "medium");
  assert.equal(sisyphusGpt("test", "gpt-6-luna").variant, "high");
  for (const m of ["gpt-5.4", "gpt-5.6", "deepseek-v4-flash"])
    assert.ok(!sisyphusGpt("test", m).redirect);
});
