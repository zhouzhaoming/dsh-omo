import test from "node:test";
import assert from "node:assert/strict";
import {
  availablePresets,
  managedPresets,
  presetConfig,
  presetScope,
  waitForPresets,
} from "../src/host/mcp-presets.ts";
import {
  isDisabledMcp,
  readOnlyMcp,
  searchAuthFailure,
  searchRateLimit,
  fetchProviderUnavailable,
  searchTool,
} from "../src/host/native-tools.ts";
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
function nativeCatalog(extra = {}) {
  const settings = {},
    saved = new Map(),
    removed = [],
    warnings = [];
  const manager = {
    list: () =>
      [...saved.keys()].map((name) => ({
        name,
        configured: true,
        status: { state: "disabled" },
      })),
    register(name, entry) {
      assert.ok(!saved.has(name));
      saved.set(name, entry);
      return () => {
        removed.push(name);
        saved.delete(name);
      };
    },
  };
  const service = managedPresets({
    manager,
    settings: () => settings,
    names: () => [],
    credential: async () => false,
    warn: (m) => warnings.push(m),
    changed: () => {},
    ...extra,
  });
  return { service, settings, saved, removed, warnings };
}
test("the desktop registry shares three remote entries and retires only its registrations", async () => {
  const { service, settings, saved, removed } = nativeCatalog();
  await Promise.all([service.sync(), service.sync(), service.sync()]);
  assert.deepEqual([...saved.keys()].sort(), [
    "context7",
    "grep_app",
    "websearch",
  ]);
  assert.equal(
    saved.get("websearch").url,
    "https://mcp.exa.ai/mcp?tools=web_search_exa",
  );
  assert.deepEqual(removed, []);
  settings.disabledMcps = ["context7"];
  await service.sync();
  assert.deepEqual(removed, ["context7"]);
  service.dispose();
  service.dispose();
  assert.equal(saved.size, 0);
  assert.equal(removed.length, 3);
});
test("existing disabled Exa, direct clients and user-added aliases take precedence", async () => {
  const { service, saved, removed } = nativeCatalog({
    names: () => ["grep-app"],
  });
  saved.set("exa", { user: true });
  await service.sync();
  assert.deepEqual([...saved.keys()], ["exa", "context7"]);
  saved.delete("exa");
  await service.sync();
  assert.ok(service.owns("websearch"));
  saved.set("exa-ai", { user: true });
  await service.sync();
  assert.ok(!service.owns("websearch"));
  service.dispose();
  assert.deepEqual(removed, ["websearch", "context7"]);
  assert.deepEqual([...saved.keys()], ["exa-ai"]);
});
test("retiring a plugin while credentials resolve cannot register late entries", async () => {
  const { service, saved } = nativeCatalog();
  const pending = service.sync();
  service.dispose();
  await pending;
  assert.equal(saved.size, 0);
});
test("Tavily configuration changes withdraw old Exa without silently using anonymous access", async () => {
  let configured = false;
  const { service, settings, saved, warnings } = nativeCatalog({
    credential: async () => configured,
  });
  await service.sync();
  settings.websearch = { provider: "tavily" };
  await service.sync();
  assert.ok(!saved.has("websearch"));
  assert.equal(warnings.length, 1);
  configured = true;
  await service.sync();
  assert.match(
    saved.get("websearch").headers.Authorization,
    /credential:TAVILY_API_KEY/,
  );
  service.dispose();
});
test("search routing accepts specific read methods and ignores model failures, web_fetch and unrelated 401s", () => {
  const alias = "mcp__exa__web_search_exa";
  assert.ok(readOnlyMcp(alias));
  assert.ok(!readOnlyMcp("mcp__exa__delete"));
  assert.ok(isDisabledMcp(alias, ["websearch"]));
  assert.equal(
    searchTool([
      "mcp__websearch__load_tools",
      "mcp__other__web_search_exa",
      alias,
    ]),
    alias,
  );
  assert.equal(searchTool([alias], "tavily"), undefined);
  assert.ok(
    searchAuthFailure(
      "web_search",
      "DeepSeek API error (HTTP 401): Authentication Fails",
    ),
  );
  assert.ok(!searchAuthFailure("web_fetch", "HTTP 401"));
  assert.ok(!searchAuthFailure("subagent", "DeepSeek API error (HTTP 401)"));
  assert.ok(!searchAuthFailure("web_search", "HTTP 503"));
  assert.ok(searchRateLimit(alias, "Exa's free MCP rate limit"));
  assert.ok(
    searchRateLimit(
      "mcp__grep_app__searchGitHub",
      'Unexpected token T, "Too Many R"...',
    ),
  );
  assert.ok(!searchRateLimit("mcp__lsp__diagnostics", "HTTP 429"));
  assert.ok(
    fetchProviderUnavailable("web_fetch", 'Error: configured web provider "test" is not registered'),
  );
  assert.ok(!fetchProviderUnavailable("web_fetch", "HTTP 429"));
  assert.ok(!fetchProviderUnavailable("web_fetch", "extract failed: HTTP 422"));
  assert.ok(
    !fetchProviderUnavailable("web_fetch", 'upstream: configured web provider "test" is not registered'),
  );
});
test("only initial handshakes of requested servers hold a search agent", async () => {
  const list = () =>
    ["exa", "unrelated"].map((name) => ({
      name,
      configured: true,
      status: { state: "connecting", attempt: 0 },
    }));
  let calls = 0;
  const manager = {
    list,
    async *watch() {
      calls++;
      yield list().slice(1);
      throw Error("did not stop watching");
    },
  };
  await waitForPresets(manager, ["context7"], signal);
  await waitForPresets(manager, ["exa"], signal);
  assert.equal(calls, 1);
});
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
