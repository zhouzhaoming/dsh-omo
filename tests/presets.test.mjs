import test from "node:test";
import assert from "node:assert/strict";
import {
  availablePresets,
  presetConfig,
  presetScope,
} from "../src/host/mcp-presets.ts";
import {
  skillBindings,
  routeSkillOperation,
  mcpToolName,
  filterSkillOutput,
} from "../src/host/skill-mcp-routing.ts";
import { builtinSkills } from "../dist/upstream.js";
import { omoSkills } from "../src/host/skill-config.ts";
import { Config } from "../src/host/schema.ts";
const catalog = builtinSkills();
const signal = new AbortController().signal;
test("eleven upstream default skills, a git alias, one browser, optional team-mode", () => {
  const names = (s) =>
    omoSkills(s, catalog)
      .map((r) => r.name)
      .sort();
  assert.deepEqual(
    names({}).filter((k) => k !== "git-master"),
    [
      "debugging",
      "frontend",
      "git",
      "hyperplan",
      "init-deep",
      "playwright",
      "remove-ai-slops",
      "review-work",
      "security-research",
      "security-review",
      "visual-qa",
    ],
  );
  assert.ok(!names({ disabledSkills: ["git"] }).includes("git-master"));
  for (const choice of ["playwright", "dev-browser", "playwright-cli"]) {
    const selected = names({
      browserProvider: choice,
      teamMode: { enabled: true },
    });
    assert.deepEqual(
      selected.filter((k) => k.includes("playwright") || k === "dev-browser"),
      [choice],
    );
    assert.ok(selected.includes("team-mode"));
  }
  assert.equal(Config({}).extendedSessionTools.get(), false);
});
test("MCP catalog refuses disabled services, read-only browsers and inactive providers", () => {
  assert.deepEqual(availablePresets({ disabledMcps: ["lsp"] }, true, true), [
    "websearch",
    "context7",
    "grep_app",
  ]);
  assert.equal(
    availablePresets({ browserProvider: "dev-browser" }, false, true).includes(
      "playwright",
    ),
    false,
  );
  assert.equal(
    availablePresets({}, false, false).includes("playwright"),
    false,
  );
  assert.equal(availablePresets({}, false, true).length, 5);
});
test("remote headers are DSH credential references, with no anonymous Tavily fallback", () => {
  const tavily = { websearch: { provider: "tavily" } };
  assert.throws(() => presetConfig("websearch", tavily, ""), /TAVILY_API_KEY/);
  for (const [server, s, ref] of [
    ["websearch", tavily, "TAVILY_API_KEY"],
    ["websearch", {}, "EXA_API_KEY"],
    ["context7", {}, "CONTEXT7_API_KEY"],
  ]) {
    const cfg = presetConfig(server, s, "", true);
    assert.equal(
      cfg.headers.Authorization,
      "Bearer $" + "{credential:" + ref + "}",
    );
    assert.equal(cfg.expandTemplates, true);
  }
  assert.deepEqual(presetConfig("websearch", {}, "").headers, {});
  assert.throws(
    () =>
      presetConfig(
        "playwright",
        { playwrightMcpCli: "relative.js" },
        process.cwd(),
      ),
    /Playwright/,
  );
});
function fake() {
  let list = [],
    tools = [],
    starts = 0,
    stops = 0;
  const scope = presetScope({
    current: () => true,
    settings: () => ({}),
    allowed: () => ["context7"],
    names: () => tools,
    manager: () => ({ list: () => list }),
    workspace: () => "",
    credential: async () => false,
    start: async () => {
      starts++;
      return {
        await: async () => tools.push("mcp__context7__query-docs"),
        dispose: async () => {
          stops++;
        },
      };
    },
  });
  return { scope, tools, list, counts: () => [starts, stops] };
}
test("an existing native server is never overwritten, even when disabled", async () => {
  const { scope, list, tools, counts } = fake();
  list.push({
    name: "context7",
    configured: true,
    status: { state: "disabled" },
  });
  await assert.rejects(scope.load("context7", signal), /disabled/);
  tools.push("mcp__context7__load_tools");
  assert.equal(await scope.load("context7", signal), tools[0]);
  scope.dispose();
  assert.deepEqual(counts(), [0, 0]);
});
test("each scope owns one mount per name and releases only its own fibers", async () => {
  const { scope, counts } = fake();
  await Promise.all([1, 2, 3].map(() => scope.load("context7", signal)));
  assert.deepEqual(counts(), [1, 0]);
  await assert.rejects(scope.load("unknown", signal));
  await assert.rejects(scope.load("playwright", signal));
  scope.dispose();
  scope.dispose();
  await assert.rejects(scope.load("context7", signal));
  assert.deepEqual(counts(), [1, 1]);
});
test("scope retirement or cancellation during discovery cannot publish a new server", async () => {
  for (const close of [true, false]) {
    const { scope, counts } = fake(),
      c = new AbortController();
    const result = scope.load("context7", c.signal);
    if (close) scope.dispose();
    else c.abort();
    await assert.rejects(result);
    assert.deepEqual(counts(), [0, 0]);
  }
});
test("bound aliases cannot escape the server namespace or override restricted skill access", () => {
  const s = {
    skillDefinitions: {
      docs: { agent: "oracle", mcp: { docs: { server: "context7" } } },
    },
  };
  const reg = new Set(["docs"]);
  const dest = skillBindings(s, reg, "oracle").get("docs");
  assert.equal(skillBindings(s, reg, "explore").size, 0);
  assert.equal(
    skillBindings({ ...s, disabledMcps: ["context7"] }, reg, "oracle").size,
    0,
  );
  const input = { mcp_name: "docs", tool_name: "query-docs" };
  assert.equal(
    routeSkillOperation(input, dest, {}).name,
    "mcp__context7__query-docs",
  );
  for (const extra of [
    { resource_name: "uri" },
    { tool_name: "x__other" },
    { cdp_url: "http://localhost:1" },
  ])
    assert.throws(() => routeSkillOperation({ ...input, ...extra }, dest, {}));
  assert.equal(mcpToolName("foo", "x".repeat(80)).length, 64);
  assert.match(
    mcpToolName("foo", "foo.bar"),
    /^mcp__foo__foo_bar_[0-9a-f]{12}$/,
  );
  assert.equal(filterSkillOutput("ONE\ntwo", "one"), "ONE");
  assert.equal(filterSkillOutput("ONE", "["), "ONE");
  assert.throws(() => filterSkillOutput("x", "X".repeat(4097)), /too long/);
});
