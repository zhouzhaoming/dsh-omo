import test from "node:test";
import assert from "node:assert/strict";
import {
  roleIds,
  categoryIds,
  resolveDelegation,
  validId,
  MAIN_ROLES,
} from "../src/config.ts";
import { Config } from "../src/host/schema.ts";
import {
  rolePrompt,
  categoryPrompt,
  categoryDescriptions,
  builtinSkills,
  builtinCommands,
  detectKeywordsWithType,
  preferredModel,
} from "../dist/upstream.js";

const settings = {
  roles: {},
  categories: {},
  keywords: ["ulw", "ultrawork"],
  auto: false,
  goal: false,
};

test("built-in roles and categories preserve the pinned role and category defaults", () => {
  assert.equal(roleIds(settings).length, 11);
  assert.equal(MAIN_ROLES.length, 4);
  assert.equal(categoryIds(settings).length, 8);
  for (const role of roleIds(settings))
    assert.ok(
      rolePrompt(
        role,
        role === "hephaestus" ? "openai/gpt-5.5" : "deepseek/deepseek-v4-pro",
      ).length > 100,
      role,
    );
  for (const category of categoryIds(settings)) {
    assert.ok(categoryDescriptions[category]);
    assert.ok(
      categoryPrompt(category, "deepseek/deepseek-v4-pro").length > 50,
      category,
    );
  }
  assert.equal(
    categoryPrompt("deep", "openai/gpt-5.5"),
    categoryPrompt("deep", "deepseek/deepseek-v4-pro"),
  );
});

test("explicit role/category selection rejects unknown, disabled, or ambiguous roles", () => {
  assert.equal(resolveDelegation(settings, "oracle").role, "oracle");
  assert.equal(
    resolveDelegation(settings, undefined, "quick").role,
    "sisyphus-junior",
  );
  assert.throws(() => resolveDelegation(settings, "oracle", "quick"));
  assert.throws(() => resolveDelegation(settings, "sisyphus"));
  assert.throws(() => resolveDelegation(settings, "random"));
  assert.throws(() =>
    resolveDelegation(
      { ...settings, roles: { oracle: { disabled: true } } },
      "oracle",
    ),
  );
  assert.equal(validId("lead"), false);
  assert.equal(validId("code-reviewer"), true);
});

test("custom role and category use exact native model selections", () => {
  const model = {
    provider: "existing",
    model: "model-id",
    reasoningEffort: "high",
  };
  const custom = {
    ...settings,
    roles: { reviewer: { model } },
    categories: { review: { model } },
  };
  assert.deepEqual(resolveDelegation(custom, "reviewer").model, model);
  assert.deepEqual(resolveDelegation(custom, undefined, "review").model, model);
  assert.doesNotThrow(() =>
    Config({
      roles: { reviewer: { name: "Reviewer", originalPrompt: "Review." } },
    }),
  );
  assert.doesNotThrow(() => Config({ roles: { reviewer: { model } } }));
});

test("OmO keywords and skills remain available without the legacy file executor", () => {
  assert.ok(
    detectKeywordsWithType("ulw fix the bug").some(
      (x) => x.type === "ultrawork",
    ),
  );
  assert.equal(detectKeywordsWithType("`ulw`").length, 0);
  assert.deepEqual(Object.keys(builtinCommands()).sort(), [
    "handoff",
    "hyperplan",
    "refactor",
    "remove-ai-slops",
  ]);
  const skills = builtinSkills();
  assert.equal(skills.length, 15);
  assert.ok(skills.every((skill) => skill.template.length > 100));
});

test("only prompt commands ship templates, and DSH teams use inline specs", () => {
  const regular = builtinCommands();
  const team = builtinCommands(true);
  for (const catalog of [regular, team]) {
    for (const { template } of Object.values(catalog)) {
      assert.match(template, /\$ARGUMENTS/);
      assert.doesNotMatch(template, /~\/\.omo\/|ulw-execute|boulder\.json/i);
    }
  }
  for (const name of ["refactor", "remove-ai-slops"]) {
    assert.doesNotMatch(regular[name].template, /team_create\(inline_spec/);
    assert.match(team[name].template, /team_create\(inline_spec/);
  }
});

test("upstream preferences only resolve native catalog identities", () => {
  const model = preferredModel(
    "explore",
    undefined,
    ["native/fixture"],
    "native/fixture",
  );
  assert.equal(model.model, "native/fixture");
});
