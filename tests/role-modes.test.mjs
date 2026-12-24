import test from "node:test";
import assert from "node:assert/strict";
import { Config as parse } from "../src/host/schema.ts";
import {
  primaryRole,
  auxiliaryRole,
  canUseRole,
  resolveDelegation,
  auxiliaryRoles,
  roleIds,
} from "../src/config.ts";
import { skillTarget } from "../src/host/skill-config.ts";

function Config(input) {
  const c = parse(input);
  return {
    roles: c.roles.get(),
    categories: c.categories.get(),
    agentOrder: c.agentOrder.get(),
  };
}
test("role grouping remains opt-in, preserves default visibility, and validates accessories", () => {
  const defaults = Config({});
  assert.deepEqual(
    roleIds(defaults).filter((id) => primaryRole(defaults, id)),
    ["sisyphus", "hephaestus", "prometheus", "atlas"],
  );
  assert.equal(primaryRole(defaults, "oracle"), false);
  assert.equal(auxiliaryRole(defaults, "oracle"), true);
  assert.equal(auxiliaryRole(defaults, "atlas"), false);
  assert.equal(auxiliaryRole(defaults, "atlas", true), true);
  assert.throws(() => Config({ roles: { oracle: { mode: "both" } } }));
  for (const color of [
    "#123",
    "#fffffff",
    "red",
    "#ABCDEF;",
    "123456",
    "rgb(0,0,0)",
  ]) {
    assert.throws(() => Config({ roles: { oracle: { color } } }));
  }
  assert.equal(
    Config({ roles: { oracle: { color: "#aBc019" } } }).roles.oracle.color,
    "#aBc019",
  );
});
test("role mode is enforced on direct tasks, the planner alias, category and team routes", () => {
  const s = Config({
    roles: {
      oracle: { mode: "primary" },
      prometheus: { mode: "primary" },
      atlas: { mode: "subagent" },
      "sisyphus-junior": { mode: "primary" },
      back: { mode: "all", disabled: true },
    },
  });
  assert.equal(primaryRole(s, "oracle"), true);
  assert.equal(primaryRole(s, "atlas"), false);
  assert.equal(
    canUseRole(s, { role: "oracle", parent: "root", teamMember: true }),
    false,
  );
  assert.equal(
    canUseRole(s, { role: "prometheus", parent: "root", planAlias: true }),
    false,
  );
  assert.equal(canUseRole(s, { role: "atlas", parent: "root" }), true);
  assert.equal(canUseRole(s, { role: "atlas" }), false);
  assert.equal(primaryRole(s, "back"), false);
  assert.equal(auxiliaryRole(s, "back"), false);
  assert.equal(resolveDelegation(s, "atlas").role, "atlas");
  for (const id of ["oracle", "plan", "prometheus", "back"]) {
    assert.equal(auxiliaryRoles(s).includes(id), false);
    assert.throws(() => resolveDelegation(s, id));
  }
  assert.throws(() => resolveDelegation(s, undefined, "quick"));
  assert.throws(() =>
    skillTarget({ agent: "oracle", subtask: true }, "atlas", s),
  );
});
test("dual-use roles only run a same-role skill locally when not explicitly delegated", () => {
  const s = Config({
    roles: { inspector: { mode: "all" }, sisyphus: { mode: "all" } },
  });
  for (const id of ["inspector", "sisyphus"]) {
    assert.equal(primaryRole(s, id), true);
    assert.equal(auxiliaryRole(s, id), true);
    assert.equal(resolveDelegation(s, id).role, id);
    assert.equal(skillTarget({ agent: id }, id, s), undefined);
    assert.equal(skillTarget({ agent: id, subtask: true }, id, s), id);
    assert.equal(skillTarget({ agent: id }, "oracle", s), id);
  }
});
