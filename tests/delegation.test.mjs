import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as upstream from "../dist/upstream.js";
import { resolveDelegation, AUX_ROLES, writerShortcut } from "../src/config.ts";
import { ulwDirective } from "../src/host/ulw.ts";

const hooks = registerHooks({
  resolve(id, context, next) {
    return id === "@dsh-omo/upstream"
      ? {
          shortCircuit: true,
          url: new URL("../dist/upstream.js", import.meta.url).href,
        }
      : next(id, context);
  },
});
const {
  delegationCatalog,
  delegationLabel,
  delegationPolicy,
  delegationToolText,
} = await import("../src/host/delegation.ts");
hooks.deregister();

const defaults = { roles: {}, categories: {} };
const catalog = delegationCatalog(defaults, "sisyphus");
test("request restrictions narrow the effective routing policy", () => {
  const offline = delegationCatalog(defaults, "sisyphus", {
    offlineOnly: true,
  });
  assert.ok(!offline.available.some((x) => x.name === "librarian"));
  assert.doesNotMatch(delegationPolicy(offline), /subagent_type="librarian"/);
  const solo = delegationCatalog(defaults, "sisyphus", { solo: true });
  assert.deepEqual(solo, { available: [], categories: [] });
  assert.deepEqual(
    delegationCatalog(defaults, "prometheus", { planning: true }).categories,
    [],
  );
});

test("Writer stays an input shortcut to the configured Writing category", () => {
  const model = { provider: "local", model: "author", reasoningEffort: "high" };
  const settings = { roles: {}, categories: { writing: { model } } };
  assert.equal(writerShortcut(settings), true);
  assert.deepEqual(resolveDelegation(settings, undefined, "writing"), {
    role: "sisyphus-junior",
    category: "writing",
    model,
  });
  assert.ok(!catalog.available.some((a) => a.name === "writer"));
  for (const writer of [{}, { disabled: true }, { mode: "primary" }])
    assert.equal(writerShortcut({ ...settings, roles: { writer } }), false);
  for (const s of [
    { ...settings, roles: { "sisyphus-junior": { disabled: true } } },
    { ...settings, roles: { "sisyphus-junior": { mode: "primary" } } },
    { ...settings, categories: { writing: { disabled: true } } },
  ]) {
    assert.equal(writerShortcut(s), false);
    assert.doesNotMatch(
      delegationPolicy(delegationCatalog(s, "sisyphus")),
      /category="writing"/,
    );
    assert.doesNotMatch(
      ulwDirective(s, "research", { limit: 3, running: 0 }),
      /category="writing"/,
    );
  }
});

test("research delegation separates evidence from writing and keeps short tasks direct", () => {
  const policy = delegationPolicy(catalog);
  assert.match(policy, /after research.*category="writing".*short answers/);
  assert.match(policy, /source references.*session_id/);
  assert.doesNotMatch(delegationPolicy(catalog, false), /category="writing"/);
  const ulw = ulwDirective(defaults, "research", { limit: 3, running: 0 });
  assert.match(ulw, /evidence before drafting.*category="writing"/);
  const writing = upstream.categoryPrompt("writing");
  assert.match(writing, /write or edit it directly/);
  assert.match(writing, /Return only the actual path/);
  assert.match(writing, /inline-only writing/);
  assert.doesNotMatch(upstream.categoryPrompt("quick"), /Document_Delivery/);
});

test("all built-in auxiliary descriptions, triggers and category gates reach the DSH model", () => {
  const tool = delegationToolText(catalog, 6);
  for (const id of AUX_ROLES) {
    const { description, metadata } = catalog.available.find(
      (r) => r.name === id,
    );
    assert.ok(description.length > 35, id);
    assert.equal(description, upstream.agentDescriptions[id]);
    assert.ok(tool.includes(description));
    if (upstream.agentMetadata[id])
      assert.equal(metadata, upstream.agentMetadata[id]);
  }
  for (const { name } of catalog.categories) {
    assert.ok(tool.includes(upstream.categoryDescriptions[name]));
    const gate = upstream.categoryCallerGuidance[name];
    if (gate) assert.ok(tool.includes(gate));
  }
  assert.match(tool, /MUST BE USED/);
  assert.match(tool, /Selection_Gate/);
  assert.match(tool, /Active child limit: 6/);
  assert.match(tool, /session_id/);
  assert.doesNotMatch(tool, /\btask_id\b|\bbg_/);
});

test("Sisyphus uses the same dynamic specialist directory and delegation ordering across models", () => {
  for (const model of [
    "rt-openai/gpt-6.2-sol-reverse",
    "provider/GLM-5.3-Flash",
    "anthropic/claude-sonnet-5",
  ]) {
    const prompt = upstream.rolePrompt(
      "sisyphus",
      model,
      catalog.available,
      ["subagent"],
      [],
      catalog.categories,
    );
    const specialist = prompt.indexOf("Is there a specialized agent");
    assert.ok(
      specialist >= 0 && specialist < prompt.indexOf("If not, is there a"),
    );
    assert.ok(prompt.includes(upstream.agentMetadata.librarian.keyTrigger));
    assert.match(prompt, /### Delegation Table/);
    assert.match(prompt, /Specialized codebase understanding agent/);
    assert.doesNotMatch(prompt, /Non-Claude|DECOMPOSE AND DELEGATE/);
    assert.match(prompt, /### Plan Agent Dependency/);
  }
  const policy = delegationPolicy(catalog);
  assert.match(policy, /independent Librarians in parallel/);
  assert.match(policy, /public-only research/);
  assert.match(policy, /implementation only/);
  assert.doesNotMatch(policy, /Orca|LangGraph|Dify/);
});

test("custom roles, disabled tools and the plan alias follow DSH configuration", () => {
  const s = {
    roles: {
      librarian: { disabled: true },
      oracle: { mode: "primary" },
      inspector: { description: "Audit evidence" },
      plan: { description: "My user-defined planner" },
      explore: { description: "My custom search" },
    },
    categories: {
      quick: { disabled: true },
      paper: { description: "Write a paper" },
    },
  };
  const c = delegationCatalog(s, "prometheus");
  const tool = delegationToolText(c, 2);
  assert.doesNotMatch(tool, /^- (quick|oracle|librarian):/m);
  assert.match(tool, /inspector: Audit evidence/);
  assert.match(tool, /plan: My user-defined planner/);
  assert.match(tool, /paper: Write a paper/);
  assert.match(tool, /explore: My custom search/);
  assert.doesNotMatch(
    delegationPolicy(c),
    /librarian|oracle|Local repository/i,
  );
  assert.ok(
    !delegationCatalog(defaults, "prometheus").available.some(
      (r) => r.name === "plan",
    ),
  );
  assert.ok(catalog.available.some((r) => r.name === "plan"));
  s.roles["sisyphus-junior"] = { disabled: true };
  const noCategories = delegationCatalog(s, "sisyphus");
  assert.deepEqual(noCategories.categories, []);
  assert.doesNotMatch(delegationToolText(noCategories, 2), /Selection_Gate/);
  assert.doesNotMatch(
    ulwDirective(s, "ulw 今日新闻", { limit: 2, running: 0 }),
    /Librarian/i,
  );
});

test("explicit roles and categories preserve their individual models and native labels", () => {
  const fast = { provider: "glm", model: "flash" },
    heavy = { provider: "custom", model: "reasoning" };
  const s = {
    roles: { librarian: { model: fast } },
    categories: {
      ultrabrain: { model: heavy },
      custom: { name: "自定义报告" },
    },
  };
  assert.equal(resolveDelegation(s, "librarian").model, fast);
  assert.equal(resolveDelegation(s, undefined, "ultrabrain").model, heavy);
  assert.equal(
    delegationLabel(s, "librarian", undefined, "检索"),
    "Librarian · 检索",
  );
  assert.equal(
    delegationLabel(s, "sisyphus-junior", "ultrabrain", "比较"),
    "Sisyphus-Junior · Ultrabrain · 比较",
  );
  assert.equal(
    delegationLabel(s, "sisyphus-junior", "custom", "汇总"),
    "Sisyphus-Junior · 自定义报告 · 汇总",
  );
  assert.throws(
    () => resolveDelegation(s, "librarian", "ultrabrain"),
    /exactly one/,
  );
});
