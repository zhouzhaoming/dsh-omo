import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedProvider,
  nativeModel,
  RequestControls,
  roleDefinition,
  selectControls,
} from "../src/host/controls.ts";
import { Config } from "../src/host/schema.ts";
import { roleIds } from "../src/config.ts";
import { canRead } from "../src/host/policy.ts";
import { toolPermission } from "../src/host/permissions.ts";
import {
  isDisabledMcp,
  nativeToolGuide,
  readOnlyMcp,
} from "../src/host/native-tools.ts";
import {
  buildSystemContentWithTokenLimit,
  rolePrompt,
} from "../dist/upstream.js";

const normal = { provider: "demo", model: "a", reasoningEffort: "low" };
const alt = { ...normal, model: "b", reasoningEffort: "high" };
test("role controls do not bleed into a different session, role, external control change or OFF", () => {
  const tracker = new RequestControls();
  const original = Object.freeze({ ...normal, maxTokens: 2300 });
  const first = tracker.apply("s", original, {
    temperature: 0,
    maxTokens: 1100,
  });
  assert.deepEqual(first, { ...normal, temperature: 0, maxTokens: 1100 });
  assert.deepEqual(tracker.apply("other", original), original);
  const next = tracker.apply("s", first, { temperature: 0.3 });
  assert.deepEqual(next, { ...original, temperature: 0.3 });
  assert.deepEqual(tracker.apply("s", next), original);
  tracker.apply("s", original, { maxTokens: 1200 });
  assert.equal(
    tracker.apply("s", { ...original, maxTokens: 1400 }).maxTokens,
    1400,
  );
  tracker.apply("s", normal, { maxTokens: 1500 });
  tracker.clear("s");
  assert.equal(
    tracker.apply("s", { ...normal, maxTokens: 1500 }).maxTokens,
    1500,
  );
});
test("role bindings override inherited categories, explicit category routes override junior defaults", () => {
  const settings = {
    roles: {
      oracle: { category: "quick", disabledTools: ["edit"] },
      "sisyphus-junior": { model: alt },
    },
    categories: {
      quick: { model: normal, disabledTools: ["pwsh"], maxTokens: 1111 },
    },
  };
  const def = roleDefinition(settings, "oracle");
  assert.deepEqual(def.model, normal);
  assert.deepEqual(def.disabledTools, ["edit", "pwsh"]);
  settings.roles.oracle.model = alt;
  assert.deepEqual(roleDefinition(settings, "oracle").model, alt);
  assert.deepEqual(
    roleDefinition(settings, "sisyphus-junior", "quick").model,
    normal,
  );
  settings.categories.quick.disabled = true;
  assert.throws(() => roleDefinition(settings, "oracle"));
});
test("model candidate fields are kept out of native ModelSelection", () => {
  const candidate = { ...alt, temperature: 0.25, maxTokens: 1850 };
  const def = {
    fallbackModels: [candidate],
    temperature: 0.5,
    maxTokens: 3030,
  };
  assert.deepEqual(nativeModel(candidate), alt);
  assert.deepEqual(selectControls(def, normal), {
    temperature: 0.5,
    maxTokens: 3030,
  });
  assert.deepEqual(selectControls(def, alt), {
    temperature: 0.25,
    maxTokens: 1850,
  });
  assert.throws(() => Config({ roles: { oracle: { temperature: 2.1 } } }));
  assert.throws(() =>
    Config({ categories: { quick: { maxPromptTokens: 0 } } }),
  );
});
test("child allowlist distinguishes an empty list from no policy and honors provider denials", () => {
  assert.ok(
    allowedProvider(
      { allowedTaskProviders: Config({}).allowedTaskProviders.get() },
      "demo",
      true,
    ),
  );
  assert.ok(!allowedProvider({ allowedTaskProviders: [] }, "demo", true));
  assert.ok(allowedProvider({ allowedTaskProviders: [] }, "demo", false));
  assert.ok(
    !allowedProvider(
      { allowedTaskProviders: ["demo"], disabledProviders: ["demo"] },
      "demo",
      true,
    ),
  );
});
test("MCP namespace, exact read methods, on-demand loading and disabled names are distinct", () => {
  for (const name of [
    "mcp__context7__query-docs",
    "mcp__websearch__web_search_exa",
    "mcp__grep_app__searchGitHub",
    "mcp__lsp__lsp_diagnostics",
    "mcp__lsp__diagnostics",
    "mcp__lsp__goto_definition",
    "mcp__lsp__status",
    "mcp__lsp__load_tools",
  ]) {
    assert.ok(readOnlyMcp(name));
    assert.ok(canRead(name));
    assert.ok(nativeToolGuide([name]).includes(name));
  }
  for (const name of [
    "mcp__lsp__lsp_rename",
    "mcp__lsp__rename",
    "mcp__lsp__format",
    "mcp__lsp__install_decision",
    "mcp__context7__query-docs-delete",
    "mcp__fake__query-docs",
    "mcp__constructor__load_tools",
    "mcp__lsp__pwsh",
    "mcp__lsp__alias__lsp_diagnostics",
  ]) {
    assert.ok(!canRead(name));
  }
  assert.ok(isDisabledMcp("mcp__context7__query-docs", ["context7"]));
  assert.ok(!isDisabledMcp("mcp__context70__query-docs", ["context7"]));
});
test("agent order cannot create agents or duplicates and Hephaestus supports DSH models unless explicitly restricted", () => {
  assert.deepEqual(
    roleIds({
      roles: {},
      agentOrder: ["atlas", "fake", "atlas", "oracle"],
    }).slice(0, 3),
    ["atlas", "oracle", "sisyphus"],
  );
  assert.throws(() =>
    rolePrompt("hephaestus", "demo/generic", [], [], [], [], undefined, false),
  );
  for (const model of [
    "qa/deepseek-v4-pro",
    "qa/GLM-5.3-Flash",
    "demo/generic",
  ]) {
    assert.match(rolePrompt("hephaestus", model), /Hephaestus/);
    assert.equal(
      rolePrompt("hephaestus", model),
      rolePrompt("hephaestus", model, [], [], [], [], undefined, true),
    );
  }
});
test("category and skill content share the upstream prompt limit and keep user task text separate", () => {
  const parts = {
    skillContent: "a".repeat(200),
    categoryPromptAppend: "b".repeat(96),
  };
  const limited = buildSystemContentWithTokenLimit(parts, 12);
  assert.ok(limited.startsWith("b".repeat(48)));
  assert.ok(limited.endsWith("[TRUNCATED]"));
  assert.equal(
    buildSystemContentWithTokenLimit(parts, undefined),
    parts.skillContent + "\n\n" + parts.categoryPromptAppend,
  );
});
test("permission families handle ask/deny, shell wildcard order and a default deny", () => {
  const p = {
    edit: "deny",
    webfetch: "ask",
    task: "deny",
    bash: {
      "*": "deny",
      "git *": "ask",
      "git status": "allow",
      "git * --force": "deny",
    },
  };
  for (const name of ["write", "edit", "apply_patch", "subagent"])
    assert.equal(toolPermission(p, name), "deny");
  assert.equal(toolPermission(p, "web_fetch"), "ask");
  assert.equal(toolPermission(p, "pwsh", { command: "git status" }), "allow");
  assert.equal(toolPermission(p, "bash", { command: "git diff" }), "ask");
  assert.equal(
    toolPermission(p, "pwsh", { command: "git clean --force" }),
    "deny",
  );
  assert.equal(toolPermission(p, "pwsh", { command: "echo text" }), "deny");
  assert.equal(toolPermission({ "*": "deny" }, "read"), "deny");
});
