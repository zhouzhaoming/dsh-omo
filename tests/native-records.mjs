import { checkOrphan } from "./check-orphan.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AUX_ROLES, CATEGORY_IDS } from "../src/config.ts";
import { builtinSkills, builtinCommands } from "../dist/upstream.js";

const data = JSON.parse(
  readFileSync(
    new URL("../review/native-evidence.json", import.meta.url),
    "utf8",
  ),
);
const cases = data.cases;
const actions = cases.flatMap((c) => c.actions);
const tagged = (tag) => cases.filter((c) => c.tags.includes("OMO_TEST_" + tag));
test("background no-response and stalled-tool deadlines are separate from live streaming and completion cache expiry", () => {
  const { data, children } = release("lifetime-0.6.2");
  const timers = data.TIMERS;
  assert.deepEqual(timers.turns, ["completed", "completed"]);
  assert.deepEqual(
    timers.replies.map((r) => r.id),
    [1, 2, 3, 0, 0].map((i) => timers.ids[i]),
  );
  assert.equal(timers.notices.length, 4);
  const [never, tooled, stream, clean, cold] = timers.replies;
  assert.equal(never.timeoutKey, "messageStalenessTimeoutMs");
  assert.equal(tooled.timeoutKey, "staleTimeoutMs");
  for (const r of [never, tooled]) {
    assert.ok(r.elapsedMs >= 60000 && r.elapsedMs < 76000);
    assert.equal(r.status, "aborted");
    assert.deepEqual(
      timers.notices.filter((n) => n.id === r.id),
      [{ id: r.id, reason: r.status, timeoutKey: r.timeoutKey }],
    );
  }
  assert.deepEqual(children.find((c) => c.id === tooled.id).tools, ["glob"]);
  assert.equal(stream.status, "completed");
  assert.ok(stream.elapsedMs > 60000);
  assert.equal(stream.output, "LIVE" + " step".repeat(8));
  assert.deepEqual(clean, cold);
  assert.deepEqual(clean, {
    id: timers.ids[0],
    status: "completed",
    output: "OMO_SMOKE",
  });
});
test("manual cancellation, native error, fast success, OFF and cold continuation produce distinct task records", () => {
  const { data, children } = release("lifetime-0.6.2");
  assert.equal(children.length, 8);
  assert.equal(data.OFF.hasTools, false);
  assert.deepEqual(data.OFF.notices, []);
  assert.deepEqual(data.CANCEL.cancelled, data.CANCEL.ids);
  for (const [key, reason] of Object.entries({
    CANCEL: "aborted",
    ERROR: "error",
    FAST: "completed",
    REOPEN: "completed",
  })) {
    const r = data[key];
    assert.equal(r.ids.length, key === "REOPEN" ? 2 : 1);
    assert.equal(new Set(r.ids).size, 1);
    assert.deepEqual(
      r.notices,
      r.ids.map((id) => ({ id, reason })),
    );
    assert.deepEqual(
      children.find((c) => c.id === r.ids[0]).turns,
      r.ids.map(() => reason),
    );
    for (const reply of r.replies) {
      assert.equal(reply.timeoutKey, undefined);
      assert.equal(reply.status, reason);
      assert.ok(reply.elapsedMs >= 0 && reply.elapsedMs < 12000);
    }
  }
  assert.ok(data.REOPEN.replies[1].elapsedMs >= 360);
});
test("summary routes and effort use DSH models without changing the dialog, and survive a cold second compression", () => {
  const data = release("summaries-0.6.2");
  assert.equal(Object.keys(data).length, 11);
  for (const [key, r] of Object.entries(data)) {
    for (const primary of r.primary)
      assert.deepEqual(primary, ["omo-fixture", null]);
    assert.equal(r.entries.length, key === "REOPEN" ? 2 : 1);
    for (const entry of r.entries) {
      assert.ok(entry.continued);
      const expected = ["DEFAULT", "UNKNOWN", "BAD", "OFF"].includes(key)
        ? ["omo-fixture", null]
        : ({
            ORACLE: ["gpt-5.5-omo-test", "medium"],
            EFFORT: ["omo-think", "low"],
            MODEL: ["gemini-local-fixture", null],
          }[key] ?? ["omo-think", "high"]);
      assert.deepEqual(entry.route, expected);
    }
  }
  assert.notEqual(data.REOPEN.entries[0].id, data.REOPEN.entries[1].id);
});
test("summary prompt includes exactly one native Oracle id only for the owning parent and respects hook and OFF controls", () => {
  const data = release("summaries-0.6.2");
  assert.equal(data.ORACLE.parent, data.CHILD.id);
  for (const [key, r] of Object.entries(data))
    for (const e of r.entries) {
      assert.equal(e.sections, ["HOOK", "OFF"].includes(key) ? 0 : 8);
      assert.deepEqual(e.delegates, key === "CHILD" ? [data.ORACLE.id] : []);
    }
});
function release(file) {
  return JSON.parse(
    readFileSync(
      new URL("../review/release/" + file + ".json", import.meta.url),
      "utf8",
    ),
  );
}
test("DSH plugin declarations resolve at root or within the scoped Web presets", () => {
  const web = release("profile-web"),
    cli = release("profile-headless");
  assert.equal(web.version, cli.version);
  assert.equal(web.version, "0.3.0-rc.4");
  const needed = [
    "session",
    "llm",
    "subagent",
    "system-prompt",
    "agent-team",
    "settings",
    "storage-domain",
    "dsh-omo",
  ];
  for (const plugin of needed)
    assert.ok(
      [web, cli].every((x) => x.rootConfigured.includes(plugin)),
      plugin,
    );
  for (const plugin of [
    "ui-sidebar",
    "ui-model-selection",
    "ui-subagent",
    "ui-conversation",
    "entry-customization",
  ])
    assert.ok(web.rootConfigured.includes(plugin), plugin);
  for (const tool of [
    "tool-subagent",
    "tool-jobs",
    "tool-pwsh",
    "tool-skill",
    "tool-fs",
    "compaction-basic",
    "tool-result-pruner",
  ]) {
    assert.ok(cli.rootConfigured.includes(tool), tool);
    assert.ok(web.nestedDefinitions.includes(tool), tool);
  }
});
test("native interrupted tool repair closes a missing result exactly once on cold resume", () => {
  const rows = release("recovery-0.6.2");
  for (const k of ["BEFORE", "AFTER", "BALANCED"]) {
    const r = rows[k];
    assert.equal(r.started, k === "BEFORE" ? 0 : 1);
    assert.ok(r.matched);
    assert.equal(r.results, 1);
    assert.equal(r.error, k !== "BALANCED");
    assert.deepEqual(r.turn, [
      k === "BALANCED" ? "completed" : "interrupted",
      "completed",
    ]);
  }
});
test("the terminal denial is verified separately from the recorded native PTY failures", () => {
  assert.ok(release("lsp-0.6.2").terminalDenial.denyGuard);
  const attempts = release("terminal-attempts");
  assert.equal(attempts.length, 4);
  assert.ok(attempts.every((t) => !t.valueReceived && t.failures.length));
  assert.ok(
    attempts.some((t) =>
      t.failures.some((message) => message.includes("exited during startup")),
    ),
  );
  assert.ok(
    attempts.some((t) =>
      t.failures.some((message) => message.includes("cleanup failed")),
    ),
  );
});
test("the six 0.3 and 0.4 packages preserve the 48-case session and tool contracts", () => {
  const checks = release("native-smoke-0.6.2");
  assert.ok(checks.results.PLAN_FORMAT.reminders.normalized);
  const baseline = release("native-smoke-0.3.0");
  for (const { results, host, count, childCount } of [
    checks,
    release("native-smoke-0.4.0"),
    release("native-smoke-0.3.3"),
    release("native-smoke-0.3.2"),
    release("native-smoke-0.3.1"),
    baseline,
  ]) {
    assert.equal(host, "0.3.0-rc.4");
    assert.equal(count, 48);
    assert.equal(childCount, results === checks.results ? 12 : 10);
    const ids = Object.values(results).flatMap((r) => [
      r.session,
      ...r.children,
    ]);
    assert.equal(new Set(ids).size, count + childCount);
    assert.equal(Object.keys(results).length, count);
    for (const record of Object.values(results)) {
      assert.equal(record.turns.at(-1), "completed");
      assert.deepEqual(
        record.children,
        record.childRequests.map((c) => c.id),
      );
    }
    assert.equal(
      results.PERMISSIONS.tools,
      "!write,!pwsh,!web_fetch,!subagent,!glob,!grep,read",
    );
    assert.equal(results.REMINDERS.reminders.usage, 3);
    assert.equal(results.NO_REMINDERS.reminders.usage, 0);
    assert.ok(
      results.MCP_JSON.reminders.json &&
        results.EMPTY.reminders.empty &&
        results.INVALID.reminders.retry,
    );
    assert.deepEqual(results.FALLBACK_OPTIONS.turns, ["error", "completed"]);
    assert.deepEqual(
      results.FALLBACK_OPTIONS.requests.map((t) => [
        t.model,
        t.temperature,
        t.maxTokens,
      ]),
      [
        ["omo-think", 0.13, 2801],
        ["gpt-5.5-omo-test", 0.39, 2321],
      ],
    );
    assert.deepEqual(
      results.ROTATE.childRequests.map((c) => c.routes[0].reasoningEffort),
      ["low", "high"],
    );
    const child = results.MCP_CHILD.childRequests[0];
    assert.equal(child.tools.filter((t) => t.startsWith("mcp__")).length, 5);
    assert.ok(!child.tools.some((t) => /rename|format/.test(t)));
    assert.doesNotMatch(results.MCP_RESTRICTED.tools, /mcp__(lsp|context7)__/);
    assert.match(results.MCP_NATIVE.tools, /mcp__context7__/);
  }
  assert.deepEqual(
    Object.keys(checks.results).sort(),
    Object.keys(baseline.results).sort(),
  );
  assert.notEqual(checks.results.IMAGE.session, baseline.results.IMAGE.session);
});
test("DSH monitors are scoped to native jobs with non-consuming observation and retained output", () => {
  const cases = release("monitor-0.6.2");
  assert.equal(Object.keys(cases).length, 17);
  for (const row of Object.values(cases))
    assert.ok(
      row.jobs.every((job) =>
        ["completed", "failed", "killed"].includes(job.status),
      ),
    );
  assert.deepEqual(cases.DEFAULT.tools, []);
  assert.deepEqual(cases.OFF.tools, []);
  for (const key of [
    "READONLY",
    "DENY",
    "NATIVE",
    "REJECT",
    "BAD",
    "PATTERN",
    "DISABLED",
  ])
    assert.equal(cases[key].jobs.length, 0, key);
  assert.ok(
    cases.LIVE.received &&
      cases.LIVE.notices.some((t) => t.includes("KEEP_LIVE")),
  );
  assert.ok(
    cases.MATCH.notices.every(
      (t) => t.includes("untrusted_observation") && !t.includes("SKIP_A"),
    ),
  );
  assert.deepEqual(
    cases.MATCH.results
      .filter((r) => r.tool === "monitor_output")
      .map((r) => r.value.lines.map((l) => l.text)),
    [["KEEP_D"], ["SKIP_A"], ["KEEP_C", "KEEP_D"]],
  );
  assert.ok(
    cases.MATCH.results
      .find((r) => r.tool === "job_output")
      .value.includes("SKIP_A"),
  );
  assert.match(cases.TIMEOUT.jobs[0].detail, /max_runtime_ms/);
  assert.equal(cases.LIMIT.jobs.length, 1);
  assert.ok(cases.LIMIT.results[1].failed);
  assert.equal(cases.STOP.active, true);
  assert.equal(cases.HOOK.active, false);
  assert.match(cases.TEARDOWN.jobs[0].detail, /OMO disabled/);
});
test("native model failures, stream silence and Oracle first-prompt silence choose only reachable routes", () => {
  const c = release("routing-0.6.2");
  assert.equal(Object.keys(c).length, 12);
  assert.deepEqual(c.BUILTIN.models, ["omo-think", "gpt-5.6-sol"]);
  assert.deepEqual(c.BUILTIN.efforts, ["low", "medium"]);
  for (const item of [
    c.MODEL,
    c.MISSING,
    c.DISABLED_PROVIDER,
    c.WAIT,
    c.SILENT,
    c.CHILD.child,
  ]) {
    assert.deepEqual(item.models, ["omo-think", "gpt-5.5-omo-test"]);
    assert.deepEqual(item.efforts, ["low", "medium"]);
    assert.equal(item.limits[1], 835);
    assert.equal(item.turns.at(-1), "completed");
  }
  assert.deepEqual(c.DISABLED.errors, [503]);
  assert.deepEqual(c.PRECEDENCE.errors, [503]);
  assert.equal(c.MODEL.notifications.length, 1);
  assert.equal(c.SILENT.notifications.length, 0);
  assert.equal(c.WAIT.stops[0].reason, "OMO model stream timeout");
  assert.equal(c.CHILD.child.stops[0].reason, "OMO first prompt timeout");
  assert.equal(c.CHILD.child.parent, c.CHILD.session);
  assert.ok(c.CHILD.childCompleted);
  for (const item of [c.WAIT_OFF, c.WAIT_NO_ROUTE, c.CHILD_OFF.child])
    assert.deepEqual(item.turns, ["completed"]);
});
test("post-write and post-edit effort normalization respects DSH permissions and ambiguity", () => {
  const c = release("plans-0.6.2");
  assert.equal(Object.keys(c).length, 6);
  for (const key of ["ALLOW", "EDIT"])
    assert.ok(c[key].text.includes("**Effort:** Medium"));
  for (const key of ["DENY", "DISABLED", "DUPLICATE"])
    assert.ok(c[key].text.includes("12 hours"));
  assert.equal(c.DISABLED.notices.length, 0);
  assert.equal(c.BAND.notices.length, 0);
  assert.equal(c.DUPLICATE.text.match(/12 hours/g).length, 2);
  assert.ok(c.BAND.text.includes("Short"));
});
test("native catalog selection uses resolved effort metadata and respects explicit and restricted routes", () => {
  const cases = release("catalog-0.6.2");
  const expected = {
    LEVEL: ["openai", "gpt-5.6-sol", "xhigh"],
    BASIC: ["openai", "gpt-5.6-sol", null],
    EXPLICIT: ["omo-fixture", "omo-think", "high"],
    QUICK: ["openai", "gpt-6-luna-fast", "low"],
    FILTER: ["omo-fixture", "omo-fixture", null],
  };
  assert.equal(Object.keys(cases).length, Object.keys(expected).length);
  for (const [key, route] of Object.entries(expected)) {
    const row = cases[key];
    assert.equal(row.child.parent, row.session);
    assert.deepEqual(row.child.requests, [route]);
    assert.deepEqual(row.child.turns, ["completed"]);
    assert.ok(
      row.requests.every(
        ([provider, model]) =>
          provider === "omo-fixture" && model === "omo-fixture",
      ),
    );
  }
});
test("request options follow native role changes, permission denial, then OFF", () => {
  const { commands, outcomes, values } = release("ui-controls");
  assert.deepEqual(commands, ["omo-wake", "omo", "omo"]);
  assert.deepEqual(
    outcomes.map((o) => o.kind),
    ["error", "success", "success"],
  );
  assert.deepEqual(
    values.map((v) => [
      v.omo,
      v.model,
      v.reasoningEffort,
      v.temperature,
      v.maxTokens,
    ]),
    [
      [true, "omo-think", "high", 0.17, 2084],
      [true, "omo-think", "low", 0.33, 1908],
      [false, "omo-fixture", undefined, undefined, 4096],
    ],
  );
  assert.ok(values.at(-1).retired);
});
test("the native dependency checks and image scaling hold in four independent profiles", () => {
  for (const file of [
    "services",
    "lsp",
    "lsp-0.3.2",
    "lsp-0.3.3",
    "lsp-0.4.0",
    "lsp-0.6.2",
  ]) {
    const { board, image } = release(file);
    assert.ok(board.blockedClaimRejected && board.staleRevisionRejected);
    assert.equal(
      board.tools.filter((t) => t === "!team_task_update").length,
      2,
    );
    assert.deepEqual(
      board.completed,
      ["task-1", "task-2"].map((id) => ({
        id,
        status: "completed",
        revision: 3,
      })),
    );
    assert.deepEqual(image.original, [1024, 512]);
    assert.deepEqual(image.requested, [256, 128]);
    assert.equal(Math.max(...image.requested), image.requestImageMaxDimension);
    assert.ok(image.received && image.encodedBytes > 0);
  }
});
test("the latest LSP build still finds definitions and diagnoses TS2322 without write access", () => {
  const { lsp } = release("lsp-0.6.2");
  assert.deepEqual(lsp.available, release("lsp").lsp.available);
  assert.ok(
    lsp.foundDefinition && lsp.diagnosedInvalidAssignment && lsp.fileUnchanged,
  );
});
test("circuit breaker releases the native slot and the exact interrupted session can continue", () => {
  const r = release("policies-0.6.2");
  assert.equal(Object.keys(r).length, 23);
  const repeat = r.BREAK_REPEAT;
  assert.equal(repeat.child.tools.length, 5);
  assert.ok(repeat.child.continued && repeat.breakerNotified);
  assert.deepEqual(repeat.child.turns, ["aborted", "completed"]);
  assert.equal(repeat.child.parent, repeat.session);
  assert.equal(repeat.newChild.parent, repeat.session);
  assert.notEqual(repeat.newChild.session, repeat.child.session);
  assert.equal(repeat.newChild.outcome, "completed");
  assert.deepEqual(r.BREAK_TOTAL.child.tools, Array(10).fill("glob"));
  assert.equal(r.BREAK_TOTAL.child.outcome, "aborted");
  assert.deepEqual(r.BREAK_DISABLED.child.tools, Array(7).fill("glob"));
  assert.equal(r.BREAK_DISABLED.child.outcome, "completed");
});
test("the native high effort is temporary and respects explicit choices and unsupported models", () => {
  const r = release("policies-0.6.2");
  assert.deepEqual(r.THINK_NATIVE.nativeSelection.slice(0, 3), [
    ["omo-think", null],
    ["omo-think", "high"],
    ["omo-think", null],
  ]);
  for (const [tag, effort] of Object.entries({
    THINK_NATIVE: "high",
    THINK_DISABLED: null,
    THINK_CODE: null,
    THINK_UNSUPPORTED: null,
    THINK_EXPLICIT: "low",
  }))
    assert.deepEqual(r[tag].efforts, [effort]);
  assert.ok(r.SHELL_READ.shellHint && !r.SHELL_OFF.shellHint);
  assert.ok(r.GIT_CONFIG.git && r.GIT_CONFIG.footer && !r.GIT_CONFIG.coauthor);
  assert.ok(r.GIT_DEFAULT.coauthor && !r.GIT_DEFAULT.footer);
  assert.deepEqual(r.BROWSER_PROVIDER.tools, ["skill"]);
  assert.deepEqual(r.BROWSER_UNSELECTED.tools, ["!skill"]);
});
test("server failures, native context pruning and filesystem skill policies remain consistent", () => {
  for (const version of ["0.3.1", "0.3.2", "0.3.3", "0.4.0", "0.6.1"]) {
    const p = release("policies-" + version);
    assert.deepEqual(p.ROUTE_ONE.turns, ["error", "error"]);
    assert.deepEqual(p.ROUTE_TWO.turns, ["error", "error", "completed"]);
    assert.deepEqual(p.ROUTE_DENY.failures, [["SERVER", 503]]);
    assert.deepEqual(p.ROUTE_DISABLED.failures, [["SERVER", 503]]);
    assert.equal(p.PRESSURE_OFF.compactions, 0);
    assert.equal(p.PRESSURE.compactions, 1);
    assert.deepEqual(p.OVERFLOW.attemptCodes, ["CONTEXT_WINDOW_EXCEEDED"]);
    assert.ok(
      p.OVERFLOW.pruned && p.OVERFLOW.checkpoint && p.OVERFLOW.roleAfter,
    );
    assert.ok(
      p.SKILL_POLICY_PUBLIC.visible && p.SKILL_POLICY_PUBLIC.description,
    );
    assert.deepEqual(p.SKILL_POLICY_INTERNAL.tools, ["!skill"]);
    assert.ok(!p.SKILL_POLICY_INTERNAL.hiddenLeaked);
  }
});
test("public MCP replies and actual TypeScript LSP access by read-only Explore", () => {
  const { queries } = release("services").publicMcp;
  assert.deepEqual(queries.map((q) => q.name).sort(), [
    "mcp__context7__query-docs",
    "mcp__context7__resolve-library-id",
    "mcp__grep_app__searchGitHub",
    "mcp__websearch__web_search_exa",
  ]);
  for (const q of queries) {
    assert.ok(q.characters > 0);
    assert.match(q.sha256, /^[a-f0-9]{64}$/);
  }
  const { lsp } = release("lsp");
  assert.equal(new Set([lsp.regular, lsp.parent, lsp.explore]).size, 3);
  assert.ok(
    lsp.foundDefinition && lsp.diagnosedInvalidAssignment && lsp.fileUnchanged,
  );
  assert.deepEqual(
    lsp.available.slice().sort(),
    [
      "diagnostics",
      "find_references",
      "goto_definition",
      "prepare_rename",
      "status",
      "symbols",
    ].map((k) => "mcp__lsp__" + k),
  );
});
test("native skill precedence, keyword filters, model eligibility and disabled command", () => {
  assert.ok(
    actions.some(
      (a) =>
        a.nativeFixture && a.ok && a.skill === "debugging" && !a.templateMatch,
    ),
  );
  for (const tag of ["DISABLED_KEYWORD", "DISABLED_HOOK", "EXPANSION_FILTER"])
    assert.ok(
      tagged(tag).some((c) => c.states.length && !c.states.some((s) => s.ulw)),
      tag,
    );
  assert.ok(
    tagged("HEPHAESTUS_BLOCKED").some(
      (c) => !c.states.length && c.roleAtLastSave === "off",
    ),
  );
  assert.ok(
    tagged("CMD_DISABLED").some(
      (c) => !c.commands.some((v) => v.name === "refactor"),
    ),
  );
  assert.ok(tagged("MODEL_CHAIN").some((c) => c.selections[0][2] === "high"));
  assert.ok(
    tagged("PLANNER_ALLOW").some((c) =>
      c.states.some((s) => s.appended.includes("OMO_PLAN_APPEND")),
    ),
  );
});
test("Atlas plan is attached to the original DSH session and refreshes after restart", () => {
  const p = JSON.parse(
    readFileSync(
      new URL("../review/plan-evidence.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(p.role, "atlas");
  assert.equal(p.file, "example.md");
  assert.ok(p.deniedAmbiguous && p.deniedTraversal);
  assert.deepEqual(
    p.history
      .filter((row) => row.source === "user")
      .map((row) => row.progress?.slice(0, 3) ?? null),
    ["1/4", "2/4", null, "3/4"],
  );
  assert.ok(p.history[4].stopped);
  assert.equal(p.history.at(-1).next, null);
});
test("read-before-write, append-only notes, edit error guidance and Atlas context", () => {
  for (const tag of ["UNREAD_WRITE", "NOTEPAD_DENY"])
    assert.ok(
      tagged(tag).some((c) =>
        c.actions.some((a) => a.name === "write" && !a.ok),
      ),
      tag,
    );
  assert.ok(
    tagged("READ_WRITE").some(
      (c) => c.actions.map((a) => a.ok && a.name).join(",") === "read,write",
    ),
  );
  assert.ok(
    tagged("EDIT_ERROR").some((c) => c.actions.some((a) => a.recovery)),
  );
  assert.ok(
    cases.some(
      (c) =>
        c.atlasDirective && c.parent && c.roleAtLastSave === "sisyphus-junior",
    ),
  );
  assert.ok(actions.some((a) => a.resumeHint));
});
test("pinned auxiliary prompt prefixes, category appends and parent links observed in actual DSH sessions", () => {
  assert.deepEqual(data.originalRolePrefixes, [...AUX_ROLES].sort());
  assert.deepEqual(data.originalCategories, [...CATEGORY_IDS].sort());
  for (const id of AUX_ROLES)
    assert.ok(
      cases.some(
        (c) =>
          c.roleAtLastSave === id &&
          c.parent &&
          c.attached &&
          c.exactRolePrefix &&
          !c.delegate &&
          (id === "sisyphus-junior" || !c.canWrite),
      ),
      id,
    );
  for (const id of CATEGORY_IDS)
    assert.ok(
      cases.some(
        (c) =>
          c.roleAtLastSave === "sisyphus-junior" &&
          c.category === id &&
          c.attached &&
          c.exactCategoryCount === 1 &&
          c.outcome === "completed",
      ),
      id,
    );
});
test("role and category edits and custom definitions reached native children", () => {
  for (const marker of [
    "OMO_ROLE_EDIT",
    "OMO_CATEGORY_EDIT",
    "OMO_CUSTOM_CATEGORY",
    "OMO_CUSTOM_ROLE",
    "OMO_CUSTOM_ROLE_EDIT",
  ])
    assert.ok(
      cases.some((c) => c.parent && c.overrideMarkers.includes(marker)),
      marker,
    );
  assert.ok(
    cases.some(
      (c) =>
        c.roleAtLastSave === "smoke-reviewer" &&
        c.selections.some((row) => row[2] === "high"),
    ),
  );
});
test("DSH capacities and planning restrictions reject invalid requests", () => {
  for (const message of [
    "active child limit: 1",
    "depth 2 exceeds maxDepth 1",
    "depth 1 exceeds maxDepth 0",
    "unknown-role",
    "Specify exactly one",
    "smoke-reviewer",
    "qa-check",
    "Prometheus 仅可",
    "未找到属于当前会话",
  ])
    assert.ok(
      data.admission.some((s) => s.includes(message)),
      message,
    );
  assert.ok(
    cases.some((c) => c.depth === 2 && c.attached && c.outcome === "completed"),
  );
  assert.ok(
    tagged("PLANNER_ALLOW").some((c) =>
      c.actions.some((t) => t.name === "write" && t.ok),
    ),
  );
  assert.ok(
    tagged("PLANNER_DENY").some((c) =>
      c.actions.some((t) => t.name === "write" && !t.ok),
    ),
  );
});
test("delegation, return, cancellation, failed children and continuation share native session ids", () => {
  for (const background of [true, false])
    assert.ok(
      actions.some(
        (a) =>
          a.name === "subagent" &&
          a.background === background &&
          a.resumed &&
          a.ok &&
          cases.some(
            (c) => c.session === a.child && c.tags.includes("OMO_TEST_RESUMED"),
          ),
      ),
    );
  for (const kind of ["completed", "error", "aborted"])
    assert.ok(
      actions.some(
        (a) =>
          a.name === "background_output" &&
          a.ok &&
          a.outcome === kind &&
          cases.some((c) => c.session === a.child && c.outcome === kind),
      ),
      kind,
    );
  assert.ok(
    actions.some(
      (a) => a.name === "background_cancel" && a.interrupted?.length === 1,
    ),
  );
  assert.ok(
    cases.some(
      (c) => c.returned && c.actions.some((a) => a.background && a.ok),
    ),
  );
});
test("all upstream skills match native tool content including retained full output", () => {
  assert.deepEqual(
    data.originalSkills,
    builtinSkills()
      .map((s) => s.name)
      .sort(),
  );
  assert.ok(cases.some((c) => c.parent && c.skillContext));
});
test("all command entries dispatch through DSH, including native goal and Atlas selection", () => {
  const commands = cases.flatMap((c) => c.commands);
  for (const name of ["goal", "stop-continuation", ...Object.keys(builtinCommands())])
    assert.ok(
      commands.some(
        (c) =>
          c.name === name &&
          c.kind === "success" &&
          (name === "stop-continuation" || c.argsForwarded),
      ),
      name,
    );
  assert.ok(
    tagged("CMD_ULW_EXECUTE").some((c) => c.roleAtLastSave === "atlas"),
  );
});
test("team lifecycle and shared task mutation are recorded by DSH", () => {
  assert.ok(cases.some((c) => c.teamMode.join(",") === "true,false"));
  assert.ok(
    cases.some((c) =>
      c.teamTasks.some(([id, rev]) => id === "task-1" && rev === 2),
    ),
  );
  for (const name of [
    "team_task_create",
    "team_task_update",
    "team_task_list",
    "team_task_get",
    "list_agents",
    "send_message",
  ])
    assert.ok(data.completedTools.includes(name), name);
});
test("native workspaces, Goal and Todo use real host services", () => {
  for (const name of [
    "glob",
    "grep",
    "edit",
    "session_info",
    "session_list",
    "session_read",
    "session_search",
    "create_goal",
    "get_goal",
    "update_goal",
  ])
    assert.ok(data.completedTools.includes(name), name);
  assert.ok(
    tagged("GOAL_GET").some(
      (c) => c.goals[0]?.[2] === 1 && c.goals.at(-1)[1] === "complete",
    ),
  );
  assert.ok(tagged("TODO").some((c) => c.continuationCount === 3));
});
test("automatic mode, stop and off are distinct and keyword expansions reach live requests", () => {
  assert.ok(
    tagged("DEFAULT_AUTO").some(
      (c) =>
        JSON.stringify(c.states.map((s) => [s.active, s.ulw])) ===
        "[[true,true],[true,false],[false,false]]",
    ),
  );
  assert.ok(tagged("AUTO_OFF").some((c) => !c.states.some((s) => s.active)));
  assert.ok(cases.some((c) => c.states.some((s) => s.combined)));
  assert.ok(cases.some((c) => c.states.some((s) => s.hyperplan && !s.ulw)));
});
test("model fallback, recovery, category distribution, tool and token restrictions", () => {
  assert.ok(
    cases.some(
      (c) =>
        c.errors.includes("SERVER") &&
        c.recoveries === 1 &&
        c.selections
          .map((s) => s[1])
          .join(",")
          .includes("omo-think,omo-fixture,omo-think"),
    ),
  );
  for (const [suffix, effort] of [
    ["E", "low"],
    ["F", "high"],
  ])
    assert.ok(
      tagged("DEEP_" + suffix).some(
        (c) =>
          c.category === "deep" &&
          c.controls[0].maxTokens === 2456 &&
          !c.controls[0].canEdit &&
          c.selections[0][2] === effort &&
          c.states[0].appended.includes("OMO_DEEP_APPENDED"),
      ),
    );
  assert.ok(
    tagged("APPENDED").some(
      (c) =>
        c.roleAtLastSave === "oracle" &&
        !c.controls[0].canGrep &&
        c.skillContext,
    ),
  );
});

test("native team lifecycle preserves task ownership and real DSH identities", () => {
  const rows = release("teams-0.6.2");
  assert.equal(Object.keys(rows).length, 17);
  const ids = new Set();
  for (const [key, row] of Object.entries(rows)) {
    ids.add(row.session);
    assert.deepEqual(row.turns, ["completed"], key);
    if (!row.children) continue;
    const { teamRunId, runtimeState: run } = row.results[0].value;
    assert.equal(run.teamRunId, teamRunId);
    assert.equal(run.leadSessionId, row.session);
    assert.equal(run.members.length, row.children.length + 1);
    for (const c of row.children) {
      ids.add(c.session);
      assert.equal(c.parent, row.session);
      assert.ok(run.members.some((m) => m.sessionId === c.session));
      assert.ok(
        !c.tools.includes("team_create") && !c.tools.includes("team_delete"),
      );
    }
    if (key === "NAMED") assert.equal(run.members[1].role, "atlas");
    else
      assert.deepEqual(row.children[0].requests[0], [
        "omo-think",
        "high",
        ["quick"],
      ]);
  }
  assert.equal(ids.size, 26);
  assert.deepEqual(rows.FLOW.modes, [true, false]);
  assert.equal(rows.FLOW.results[4].value.tasks.pending, 1);
  assert.equal(
    rows.FLOW.results[0].value.teamRunId,
    rows.FLOW.results[1].value.teamRunId,
  );
  assert.deepEqual(rows.NAMED.modes, [true]);
  assert.equal(rows.NAMED.results[5].value[0].status, "not-started");
  assert.equal(rows.KEYWORD.results[2].value.deleted, true);
  assert.equal(rows.HOOK.header, false);
  for (const name of ["OFF", "READONLY", "DEFAULT", "TOOL"])
    assert.ok(!rows[name].tools.includes("team_create"));
});
test("shutdown messages wake only the addressed worker and preserve native permission errors", () => {
  const {
    FLOW,
    MEMBER,
    FORCE,
    GUARD,
    FAILED,
    MAIL,
    DENIED,
    LIMIT,
    ROUTE,
    CAPACITY,
  } = release("teams-0.6.2");
  assert.deepEqual(FLOW.children[0].mail, [
    "shutdown_request",
    "shutdown_request",
  ]);
  const decisions = FLOW.results[14].value.shutdownRequests;
  assert.equal(decisions.length, 2);
  assert.equal(decisions[0].rejectedReason, "one check pending");
  assert.ok(decisions[1].approvedAt);
  assert.deepEqual(MEMBER.mail, ["shutdown_approved"]);
  assert.equal(MEMBER.children[0].results[0].value.approverName, "worker");
  assert.equal(MEMBER.results[2].value.members[1].status, "shutdown_approved");
  assert.deepEqual(FORCE.children[0].turns, ["aborted"]);
  assert.equal(FAILED.results[1].value.members[1].status, "errored");
  assert.match(GUARD.results[1].value, /permission denied: send_message/);
  assert.equal(GUARD.results[2].value.shutdownRequests.length, 0);
  assert.match(MAIL.results[1].value, /payload limit/);
  assert.match(MAIL.results[2].value, /unread limit/);
  assert.equal(MAIL.children[0].turns.length, 2);
  assert.equal(MAIL.results[4].value.bounds.maxWallClockMinutes, 17);
  assert.equal(
    MAIL.results[4].value.bounds.maxParallelMembers,
    MAIL.results[4].value.concurrency.limit,
  );
  for (const item of [DENIED, LIMIT, ROUTE, CAPACITY]) {
    assert.equal(item.results[0].failed, true);
    assert.ok(!item.children);
  }
});

test("DSH skill registry reports the effective metadata, description and role", () => {
  const rows = release("skills-0.6.2");
  assert.equal(Object.keys(rows).length, 16);
  for (const row of Object.values(rows))
    assert.deepEqual(row.turns, ["completed"]);
  assert.deepEqual(rows.DIRECT.metadata, {
    argumentHint: "QA_GESTURE_HINT",
    license: "MIT",
    compatibility: "DSH",
    source: "QA",
  });
  assert.ok(
    rows.ARGS.observations.at(-1).body && rows.ARGS.observations.at(-1).hint,
  );
  assert.deepEqual(rows.DIRECT.injected, ["qa-check"]);
  assert.equal(rows.CHILD.metadata.role, "oracle");
  assert.equal(rows.CHILD.children[0].parent, rows.CHILD.session);
  assert.deepEqual(rows.CHILD.children[0].requests, [["omo-think", "high"]]);
  assert.deepEqual(rows.MODEL.requests, [["omo-think", "high"]]);
  assert.deepEqual(rows.CHILD.requests, [["omo-fixture", null]]);
  assert.ok(
    rows.CHILD.observations.at(-1).delegated &&
      !rows.CHILD.observations.at(-1).body,
  );
});
test("DSH skill exclusions and permission intersections keep disabled and delegated content out of the parent", () => {
  const rows = release("skills-0.6.2");
  for (const key of [
    "OFF",
    "EXCLUDED",
    "UNKNOWN",
    "MISMATCH",
    "GATED",
    "DISABLE",
    "OVERRIDE",
    "ALLOW",
  ]) {
    assert.deepEqual(rows[key].injected, []);
    assert.ok(
      !rows[key].children && rows[key].observations.every((o) => !o.body),
    );
  }
  for (const key of ["DENY", "EMPTY"])
    assert.match(rows[key].results[0].error, /does not allow tool: glob/);
  assert.equal(rows.FREE.results[0].failed, false);
  assert.equal(rows.NATIVE.observations.at(-1).native, true);
});
test("native question labels and command-specific shell policies apply before DSH dispatch", () => {
  const rows = release("inputs-0.6.2");
  assert.equal(Object.keys(rows).length, 17);
  for (const key of ["GIT", "CHAIN", "MULTILINE", "ALLOW"]) {
    assert.equal(rows[key].prefixes, 1);
    assert.ok(rows[key].env);
  }
  for (const key of ["CHAINOFF", "STRICT", "BLOCK", "TEXT"])
    assert.equal(rows[key].prefixes, 0);
  assert.equal(rows.WARNING.warning, 1);
  assert.equal(rows.MUTED.warning, 0);
  assert.ok(rows.TEXT.quoted && rows.BLOCK.denied);
  assert.equal(rows.ASK.options[0].label, "123456789012345678901234567...");
  assert.equal(rows.ASK.options[0].description, "Full choice A");
  assert.ok(rows.ASK.pending && rows.LABEL.options[0].label.length > 30);
  assert.notEqual(rows.COLLIDE.options[0].label, rows.COLLIDE.options[1].label);
  assert.ok(
    rows.GIT.env &&
      rows.GIT.prefixed &&
      rows.PLAIN.literal &&
      rows.POLICY.denied,
  );
  assert.ok(
    !rows.OFF.prefixed && !rows.NOENV.prefixed && !rows.POLICY.prefixed,
  );
});

test("cancelled DSH subagents close each call before resume", () => {
  const rows = release("pairs-0.6.2"),
    policies = release("policies-0.6.2");
  for (const [name, count] of [
    ["BREAK_TOTAL", 10],
    ["BREAK_REPEAT", 5],
    ["BREAK_DISABLED", 7],
  ]) {
    const { session, child } = policies[name],
      row = rows[child.session];
    assert.equal(row.parent, session);
    assert.deepEqual(row.turns, child.turns);
    assert.equal(row.records.length, count);
    assert.equal(new Set(row.records.map((r) => r.id)).size, count);
    for (const [i, r] of row.records.entries()) {
      assert.ok(r.request < r.call && r.call < r.result);
      assert.equal(
        r.status,
        i === count - 1 && child.outcome === "aborted"
          ? "aborted"
          : "completed",
      );
    }
  }
});
test("DSH task board shares dependencies, revisions, permissions and todo projections", () => {
  const r = release("workflow-0.6.2");
  assert.equal(Object.keys(r).length, 24);
  for (const row of Object.values(r))
    assert.deepEqual(row.turns, ["completed"]);
  assert.deepEqual(
    r.BOARD.results.flatMap((q, i) => (q.failed ? [i] : [])),
    [2, 6],
  );
  assert.match(r.BOARD.results[2].value, /unfinished dependencies/);
  assert.match(r.BOARD.results[6].value, /stale team task/);
  assert.deepEqual(
    r.BOARD.results[11].value.tasks.map((t) => t.status),
    ["completed", "completed"],
  );
  assert.equal(r.BOARD.board, true);
  assert.match(
    r.PERMISSION.results[0].value,
    /permission denied: team_task_create/,
  );
  assert.match(r.NATIVE.results[1].value, /team_task_list/);
  for (const k of ["OFF", "HOOK", "STANDARD"]) {
    assert.equal(r[k].todoWrites, 1);
    assert.equal(r[k].results[1].value, "QA_LEGACY_READER");
    assert.equal(r[k].format, k === "STANDARD");
    assert.equal(r[k].board, k === "HOOK");
  }
});
test("explicit plan aliases retain native prompts, planning guards, TDD preference and parent on resume", () => {
  const r = release("workflow-0.6.2");
  for (const k of ["PLAN", "MENTION", "NOTDD", "RESUME"]) {
    const row = r[k],
      [child] = row.children;
    assert.equal(row.children.length, 1);
    assert.equal(child.parent, row.session);
    assert.ok(child.plan);
    assert.deepEqual(child.requests[0], ["omo-think", "high"]);
    assert.deepEqual(
      child.appends,
      k === "RESUME" ? [true, true] : [k !== "NOTDD"],
    );
  }
  assert.match(r.PLAN.children[0].results[0].value, /Prometheus/);
  assert.ok(r.CUSTOM.children[0].custom && !r.CUSTOM.children[0].plan);
  assert.deepEqual(r.RESUME.children[0].turns, ["completed", "completed"]);
  for (const k of ["SELF", "ROLE", "DISABLE", "REPLACE"])
    assert.ok(!r[k].children && r[k].results[0].failed);
});
test("Sisyphus follows the DSH catalog and preserves explicitly selected reasoning levels", () => {
  const r = release("workflow-0.6.2");
  assert.deepEqual(r.SWITCH.routingNotice, ["redirect"]);
  assert.deepEqual(r.SWITCH.requests[0], ["gpt-5.5-omo-test", "high"]);
  for (const k of ["UNBOUND", "STAY", "GPTDISABLED"]) {
    assert.deepEqual(r[k].requests[0], ["gpt-5.2", null]);
    assert.deepEqual(r[k].routingNotice, k === "GPTDISABLED" ? [] : ["keep"]);
  }
  assert.deepEqual(r.SIX.requests[0], ["gpt-6", "high"]);
  assert.deepEqual(r.UNSUPPORTED.requests[0], ["gpt-6-disabled", null]);
  assert.deepEqual(r.HIGH.requests[0], ["gpt-5.5-omo-test", "high"]);
  assert.deepEqual(r.VARIANT.requests[0], ["gpt-5.5-omo-test", "medium"]);
});
test("DSH local gateways use one effective event, distinguish HTTP errors from model turns and stay off when disabled", () => {
  const r = release("gateway-0.6.2");
  assert.equal(Object.keys(r).length, 13);
  for (const row of Object.values(r))
    assert.deepEqual(row.turns, ["completed"]);
  assert.deepEqual(r.DIRECT.events, [
    {
      event: "session.created",
      method: "PUT",
      instruction: "direct session.created",
    },
  ]);
  assert.deepEqual(
    r.TWICE.events.map((e) => e.event),
    ["session-start", "stop"],
  );
  for (const key of ["ALIAS", "TIMEOUT", "REJECT"])
    assert.deepEqual(r[key].events, [
      {
        event: "session-start",
        method: "POST",
        instruction: "start session-start in work for " + r[key].session,
      },
    ]);
  for (const key of [
    "MISSING",
    "DISABLED",
    "OFF",
    "HOOK",
    "INVALID",
    "UNKNOWN",
    "COMMAND",
    "GUARD",
  ])
    assert.deepEqual(r[key].events, [], key);
  assert.deepEqual(r.COMMAND.command, [
    r.COMMAND.session,
    "start session-start in work for " + r.COMMAND.session,
  ]);
  assert.equal(r.GUARD.command, null);
});

test("native cold resumes stay within a lineage and drop duplicate deliveries", () => {
  const before = release("duplicate-before-0.4.3");
  assert.deepEqual(before.SECOND.tags, ["SECOND", "AGAIN", "AGAIN"]);
  assert.equal(
    before.ROOT.calls
      .slice(6)
      .filter((c) => c.returned === before.SECOND.session).length,
    2,
  );
  const { ROOT, FIRST, SECOND, NEST, GRANDCHILD, ERROR, FOREIGN } =
    release("lineage-0.6.2");
  assert.notEqual(FIRST.session, SECOND.session);
  assert.equal(GRANDCHILD.parent, NEST.session);
  for (const child of [FIRST, SECOND, NEST, ERROR])
    assert.equal(child.parent, ROOT.session);
  assert.deepEqual(SECOND.tags, ["SECOND", "AGAIN"]);
  assert.ok(FIRST.tags.includes("MORE"));
  assert.deepEqual(ERROR.turns, ["error", "completed"]);
  assert.equal(ROOT.calls[4].returned, FIRST.session);
  assert.equal(ROOT.calls[5].returned, ERROR.session);
  assert.equal(ROOT.calls.slice(6).filter((c) => c.rejected).length, 1);
  assert.equal(
    ROOT.calls.slice(6).filter((c) => c.returned === SECOND.session).length,
    1,
  );
  assert.ok(FOREIGN.calls[0].denied && FOREIGN.calls[0].rejected);
});
test("native supervised background notices are scoped and optional", () => {
  const { data, children } = release("supervision-0.6.2");
  for (const k of ["ON", "AUTO", "HOOK", "FALSE", "DEFAULT"]) {
    assert.deepEqual(
      data[k].notices,
      ["ON", "AUTO"].includes(k) ? [children[k].session] : [],
    );
    assert.equal(children[k].parent, data[k].session);
    assert.deepEqual(children[k].turns, ["completed"]);
    assert.equal(data[k].deliveries, 1);
  }
  assert.deepEqual(children.AUTO.models, children.FALSE.models);
});
test("native synchronous supervision returns once and the 60s limit aborts only its own child", () => {
  const { data, children } = release("supervision-0.6.2");
  for (const k of ["SYNC", "PLAIN", "DEADLINE"]) {
    assert.equal(data[k].deliveries, 0);
    assert.equal(data[k].supervised, k === "SYNC");
    assert.equal(data[k].returnedResult, k !== "DEADLINE");
    assert.equal(data[k].error, k === "DEADLINE");
    assert.deepEqual(data[k].turns, ["completed"]);
  }
  assert.ok(data.DEADLINE.deadline);
  assert.deepEqual(children.DEADLINE.turns, ["aborted"]);
});

test("duplicate pruning retains the newer call and the current surface survives cold replay", () => {
  const rows = release("pruning-0.6.2");
  assert.equal(Object.keys(rows).length, 27);
  assert.deepEqual(rows.ON.turns, ["completed", "completed"]);
  for (const key of ["ON", "DETAILED", "MINIMAL", "SILENT", "UNPROTECTED"]) {
    const row = rows[key];
    assert.equal(row.errors, 1);
    assert.equal(row.summaries, 0);
    assert.deepEqual(row.changes, [
      {
        index: 0,
        mode:
          key === "SILENT" ? "off" : key === "MINIMAL" ? "minimal" : "detailed",
      },
    ]);
  }
});
test("repeated overflow defers to DSH and protected calls skip OmO replacement", () => {
  const rows = release("pruning-0.6.2");
  assert.equal(rows.REPEAT.errors, 2);
  assert.equal(rows.REPEAT.summaries, 1);
  assert.deepEqual(rows.REPEAT.changes, [
    { index: 0, mode: "detailed" },
    { index: 1, mode: "native" },
  ]);
  for (const key of [
    "PROTECTED",
    "RECENT",
    "HOOK",
    "STRATEGY",
    "DISABLED",
    "OFF",
  ]) {
    assert.equal(rows[key].summaries, 1);
    assert.deepEqual(rows[key].changes, [
      { index: 0, mode: "native" },
      { index: 1, mode: "native" },
    ]);
  }
});
test("early native size pruning and overflow-only size pruning remain opt-in", () => {
  const rows = release("pruning-0.6.2");
  assert.deepEqual(rows.ALL.changes, rows.AGGRESSIVE.changes);
  assert.equal(rows.ALL.changes.length, 2);
  assert.equal(rows.ALL.errors, 0);
  assert.equal(rows.AGGRESSIVE.errors, 1);
  assert.equal(rows.AGGRESSIVE.summaries, 0);
  assert.deepEqual(rows.NORMAL.changes, []);
  assert.deepEqual(rows.TRUNCATOR.changes, []);
});
test("tool cap follows pinned priority and leaves native Goal independent", () => {
  const rows = release("registry-0.6.2");
  assert.equal(rows.FULL.plugin.length, 8);
  assert.ok(rows.FULL.plugin.includes("look_at"));
  assert.deepEqual(rows.THREE.plugin, [
    "background_cancel",
    "background_output",
    "subagent",
  ]);
  assert.deepEqual(rows.ONE.plugin, ["subagent"]);
  assert.deepEqual(rows.FILTER.plugin, ["session_info"]);
  assert.equal(rows.LIMITED.plugin.length, 4);
  assert.deepEqual(rows.GOAL.goals, []);
  assert.deepEqual(rows.HOOK.goals, rows.OFF.goals);
  assert.equal(rows.OFF.goals.length, 3);
  assert.ok(rows.OFF.fork && !rows.FULL.fork);
  assert.equal(rows.NATIVE.goalChanges.at(-1), "complete");
  assert.deepEqual(rows.HOOK.goalChanges, []);
});

test("pinned Atlas verification toggles the commit reminder and pauses for final approval", () => {
  const { data: d, children } = release("atlas-0.6.2");
  assert.equal(Object.keys(d).length, 24);
  assert.equal(children.length, 21);
  for (const k of ["COMMIT", "NOCOMMIT"]) {
    assert.deepEqual(d[k].command, ["success"]);
    assert.equal(d[k].reminders[0].commit, k === "COMMIT");
    assert.equal(d[k].reminders[0].next, k === "COMMIT" ? 8 : 7);
  }
  for (const k of ["APPROVE", "REJECT", "MISSING"]) {
    assert.equal(d[k].continuesAfter, 0);
    assert.ok(d[k].denied);
  }
  assert.deepEqual(
    d.DOUBLE.reminders.map((x) => x.final),
    ["waiting", "approval"],
  );
  assert.ok(
    !d.DISABLE.reminders[0].verification && d.SOLO.reminders[0].verification,
  );
});
test("fallback annotations stay off by default and do not rename user titles", () => {
  const { data: d } = release("atlas-0.6.2");
  for (const k of ["TITLE", "TITLEOFF", "TITLEUSER"])
    assert.deepEqual(d[k].turns, ["error", "completed"]);
  assert.deepEqual(d.TITLE.titles, ["omo-fixture/gpt-5.5-omo-test medium]"]);
  assert.deepEqual(d.TITLEOFF.titles, []);
  assert.ok(d.TITLEUSER.pinned && d.TITLEUSER.titles.length === 0);
});
test("pinned environment text is scoped and workspace instructions stay host-owned", () => {
  const { data: d, children } = release("atlas-0.6.2");
  assert.deepEqual(d.FORGE.env, [1]);
  assert.deepEqual(d.ENV.env, [1]);
  assert.deepEqual(d.NOENV.env, [0]);
  for (const c of children)
    assert.deepEqual(c.env, c.key === "LIB" ? [1] : [0]);
  assert.deepEqual(
    release("reviews-0.6.2").data.FORGE.instructionCounts,
    [1, 1, 1],
  );
});
test("Momus retains a verdict for one distinct plan and retrieves it from the same child after cold resume", () => {
  const { data: d, children } = release("reviews-0.6.2");
  assert.equal(children.length, 9);
  for (const k of ["OKAY", "DUPLICATE", "REJECT", "WINDOWS"]) {
    const v = d[k].info[0].review;
    assert.equal(v.verdict, k === "REJECT" ? "reject" : "okay");
    assert.equal(v.planPath, ".omo/plans/qa.md");
    assert.equal(v.model, "omo-fixture/omo-think");
    assert.match(v.planHash, /^[a-f0-9]{64}$/);
  }
  assert.deepEqual(d.OKAY.info[0], d.OKAY.info[1]);
  for (const k of ["OTHER", "OFF", "OUTSIDE", "MISSING", "TWO"])
    assert.equal(d[k].info[0].review, null, k);
});

test("background Atlas notices bind to actual completed children and restore the review gate after restart", () => {
  const { data: d, children } = release("atlas-0.6.2");
  for (const [key, outcome] of Object.entries({
    BGOK: "approval",
    BGMISSING: "missing",
    BGREJECT: "rejected",
  })) {
    const item = d[key];
    assert.deepEqual(item.notices, [outcome, "resume-" + outcome]);
    assert.equal(item.settlements.length, 1);
    const [end] = item.settlements;
    assert.ok(
      children.some(
        (c) =>
          c.session === end.id &&
          c.parent === item.session &&
          end.reason === "completed",
      ),
    );
    assert.equal(item.continuesAfter, 0);
    assert.ok(item.denied);
  }
  assert.deepEqual(d.APPROVE.notices, ["resume-approval"]);
  assert.deepEqual(d.BGDISABLE.notices, []);
  assert.equal(d.BGFAIL.settlements[0].reason, "error");
  assert.deepEqual(d.BGFAIL.notices, []);
});
test("Atlas counts independent approvals across processes only for unchanged plans", () => {
  const { data: d } = release("atlas-0.6.2");
  for (const key of ["BGPARTIAL", "BGCHANGED"]) {
    assert.deepEqual(d[key].notices, ["waiting"]);
    assert.equal(
      d[key].reminders.at(-1).final,
      key === "BGPARTIAL" ? "approval" : "waiting",
    );
    assert.deepEqual(d[key].turns, ["completed", "completed", "completed"]);
  }
});
test("DSH owns redirect caps, origin changes and response notices even with OMO off", () => {
  const d = release("adapters-0.6.2");
  assert.ok(d.WEB.fetched && d.WEBTEN.fetched);
  assert.equal(d.WEB.hops.length, 6);
  assert.equal(d.WEBTEN.hops.length, 11);
  assert.deepEqual(d.WEBLIMIT.hops, d.WEBOFF.hops);
  assert.ok(d.WEBLIMIT.limit && d.WEBOFF.limit);
  assert.ok(d.WEBCROSS.cross && d.WEBMISSING.missing);
  assert.deepEqual(d.WEBCROSS.hops, [1]);
});
test("role restrictions enforce repeat and external workspace decisions without replacing DSH approvals", () => {
  const d = release("adapters-0.6.2");
  assert.deepEqual(d.LOOP.failed, [false, false, true, true]);
  assert.equal(d.LOOP.restricted, "repeat");
  assert.equal(d.LOOPASK.restricted, "approval");
  for (const key of ["LOOPOFF", "LOOPCHANGE", "LOOPALLOW"])
    assert.ok(!d[key].failed.some(Boolean));
  assert.equal(d.EXTERNAL.restricted, "external");
  assert.equal(d.MOVE.restricted, "external");
  assert.equal(d.EXTERNALASK.restricted, "approval");
  assert.ok(
    !d.EXTERNAL.outside && d.EXTERNALALLOW.outside && d.INTERNAL.inside,
  );
});
test("completed native compaction protects detailed todos without reintroducing old lists", () => {
  const d = release("adapters-0.6.2");
  for (const key of [
    "TODO",
    "TODOHOOK",
    "TODOOFF",
    "TODOEMPTY",
    "TODOCHANGE",
  ]) {
    assert.equal(d[key].compacted, 1);
    assert.ok(d[key].compactBeforeLast);
  }
  const boot = "Complete ALL implementation tasks",
    detail = "QA original detail";
  assert.deepEqual(d.TODO.todos, [detail, detail]);
  assert.deepEqual(d.TODOHOOK.todos, [detail, boot]);
  assert.deepEqual(d.TODOOFF.todos, d.TODOHOOK.todos);
  assert.deepEqual(d.TODOCHANGE.todos, [detail, "QA new detail", boot]);
  assert.deepEqual(d.TODOEMPTY.todos, [boot]);
});
test("extended board fields use real task revisions and reopen without a second board", () => {
  const d = release("board-0.6.2");
  assert.equal(Object.keys(d).length, 10);
  const a = d.FIELDS.answers;
  assert.equal(d.FIELDS.journal, 5);
  assert.equal(a[0].thread_id, d.FIELDS.session);
  assert.equal(a[0].parent_id, "original");
  assert.equal(a[4].repo_url, "https://example.com/project");
  assert.equal(a[4].active_form, "Checking");
  assert.deepEqual(a[4].metadata, { score: 2, nested: { ok: true } });
  assert.deepEqual(a[3].blockedBy, ["task-1", "task-2"]);
  assert.deepEqual(a[4].blocks, ["task-2", "task-3"]);
  assert.match(a[5].error, /stale team task/);
  assert.deepEqual(a[10], a[4]);
  assert.equal(d.SEPARATE.answers[1].id, a[0].id);
  assert.equal(d.SEPARATE.answers[1].metadata, undefined);
  assert.notEqual(d.SEPARATE.session, d.FIELDS.session);
});
test("board default pages hide completed tasks and resolve only the list projection of blockers", () => {
  const d = release("board-0.6.2"),
    a = d.LIST.answers;
  assert.deepEqual(
    a[7].tasks.map((t) => t.id),
    ["task-2", "task-4"],
  );
  assert.deepEqual(a[7].tasks[0].blockedBy, []);
  assert.deepEqual([...a[8].tasks, ...a[9].tasks], a[7].tasks);
  assert.deepEqual(
    a[10].tasks.map((t) => t.id),
    ["task-1"],
  );
  assert.deepEqual(a[11].blockedBy, ["task-1"]);
  assert.deepEqual(d.DELETE.answers[4].tasks, []);
  assert.equal(d.DELETE.answers[3].metadata, undefined);
});
test("board annotations respect native team ownership, role restrictions and the off switch", () => {
  const d = release("board-0.6.2");
  for (const key of Object.keys(d)) {
    assert.deepEqual(d[key].tools, [
      "team_task_create",
      "team_task_get",
      "team_task_list",
      "team_task_update",
    ]);
    assert.deepEqual(d[key].adapted, [!["OFF", "NATIVE"].includes(key)]);
  }
  assert.equal(d.MEMBER.session, d.PEER.parent);
  assert.deepEqual(d.PEER.answers[0], d.MEMBER.answers[0]);
  assert.match(d.PEER.answers[1].error, /owner or Team Lead/);
  assert.match(d.DENY.answers[1].error, /permission denied/);
  assert.deepEqual(d.DENY.answers[0], d.DENY.answers[3]);
  assert.equal(d.INVALID.journal, 1);
  assert.equal(d.INVALID.answers.at(-1).revision, 1);
});

test("the latest local window is anchored and translated before DSH commits the tool arguments", () => {
  const rows = release("hashline-0.6.2");
  assert.equal(Object.keys(rows).length, 14);
  assert.deepEqual(rows.BATCH.records[0].anchors, [
    "1#KM",
    "2#BB",
    "3#RZ",
    "4#HZ",
  ]);
  assert.equal(
    rows.BATCH.records[1].updated,
    "start\nfirst\nnew\n}\nafter\nlast",
  );
  assert.ok(rows.BATCH.records[1].diffs > 0);
  assert.equal(rows.BATCH.records[2].lines, 6);
  assert.equal(rows.BATCH.bytes, 35);
  assert.deepEqual(rows.WINDOW.records[0].anchors, ["2#BB", "3#RZ"]);
  assert.equal(rows.WINDOW.records[1].updated, "\nmiddle\n");
  assert.equal(
    rows.WRITE.records[0].notice,
    "File written successfully. 2 lines written.",
  );
  assert.ok(rows.LONG.records[0].truncated);
  assert.deepEqual(rows.LONG.records[0].anchors, []);
});
test("hashline stale, malformed, mixed, denied and off cases retain native behavior", () => {
  const d = release("hashline-0.6.2");
  for (const [k, rx] of Object.entries({
    STALE: /Read this exact/,
    GUESS: /mismatch/,
    PARTIAL: /boundary/,
    MIXED: /combine/,
    READONLY: /Prometheus/,
    DENY: /permission denied/,
  })) {
    assert.match(d[k].records.at(-1).error, rx);
    if (k !== "STALE") assert.equal(d[k].bytes, 24);
  }
  for (const [k, row] of Object.entries(d)) {
    assert.deepEqual(row.schema, [!["HOOK", "DEFAULT", "OFF"].includes(k)]);
    assert.deepEqual(
      row.turns,
      ["BATCH", "HOOK", "OFF"].includes(k)
        ? ["completed", "completed"]
        : ["completed"],
    );
  }
  for (const k of ["HOOK", "DEFAULT", "OFF"]) {
    assert.equal(d[k].records[1].updated, "literal");
    assert.ok(
      d[k].records
        .filter((r) => r.name === "read")
        .every((r) => !r.anchors.length),
    );
  }
});
test("project rules follow the pinned source order and exclusions on read, edit, patch and write", () => {
  const d = release("rules-0.6.2");
  assert.equal(Object.keys(d).length, 9);
  assert.deepEqual(d.MATCH.tokens, [
    "QA_RULE_SUB",
    "QA_RULE_COPILOT",
    "QA_RULE_SOURCE",
    "QA_RULE_COMMON",
    "QA_RULE_TYPED",
  ]);
  assert.deepEqual(
    d.EXCLUDE.tokens,
    d.MATCH.tokens.filter((s) => s !== "QA_RULE_SOURCE"),
  );
  assert.deepEqual(d.PLAIN.tokens, [
    "QA_RULE_SUB",
    "QA_RULE_COPILOT",
    "QA_RULE_COMMON",
  ]);
  assert.deepEqual(d.NESTED.tokens, ["QA_RULE_INNER"]);
  assert.deepEqual(d.PATCH.tokens, d.MATCH.tokens);
  assert.deepEqual(d.WRITE.tokens, [
    "QA_RULE_COMMON",
    "QA_RULE_TYPED",
    "QA_RULE_COPILOT",
  ]);
  assert.deepEqual(d.MATCH.calls, ["read", "edit", "read"]);
  assert.deepEqual(d.PATCH.calls, ["apply_patch"]);
  assert.deepEqual(d.WRITE.calls, ["write"]);
});
test("project rules do not duplicate on reopen or bypass the read permission and off switches", () => {
  const d = release("rules-0.6.2");
  assert.deepEqual(d.MATCH.reopen, [d.MATCH.tokens, d.MATCH.tokens]);
  assert.equal(d.MATCH.notices.length, 5);
  assert.deepEqual(d.MATCH.turns, ["completed", "completed"]);
  for (const k of ["DENY", "HOOK", "OFF"]) assert.deepEqual(d[k].notices, []);
  for (const row of Object.values(d))
    assert.doesNotMatch(JSON.stringify(row), /QA_RULE_BAD|QA_RULE_LEGACY/);
});
test("true DSH child identity and category survive spoofed text, background output and cold continuation", () => {
  const d = release("metadata-0.6.2");
  for (const key of ["SYNC", "BG"]) {
    const row = d[key],
      bg = key === "BG";
    assert.equal(row.id, row.child.parent);
    assert.deepEqual(row.child.turns, ["completed", "completed"]);
    assert.deepEqual(
      row.calls.map((c) => c.name),
      bg
        ? ["subagent", "background_output", "subagent", "background_output"]
        : ["subagent", "subagent"],
    );
    assert.equal(new Set(row.calls.map((c) => c.id)).size, row.calls.length);
    assert.ok(row.calls.some((c) => c.spoof));
    for (const [i, c] of row.calls.entries()) {
      assert.equal(c.error, false);
      assert.equal(c.meta.sessionId, row.child.id);
      assert.equal(c.meta.taskId, row.child.id);
      assert.equal(c.meta.backgroundTaskId, bg ? row.child.id : undefined);
      assert.equal(c.meta.agent, bg ? "sisyphus-junior" : "oracle");
      assert.equal(c.meta.category, bg ? "quick" : undefined);
      if (i) assert.equal(c.target, row.child.id);
    }
  }
  assert.ok(d.FORBIDDEN.calls[0].error);
  assert.equal(d.FORBIDDEN.calls[0].meta, undefined);
});
test("Atlas finishes each task on the native write and emits a single completion across reopen", () => {
  const d = release("work-0.6.2");
  assert.equal(Object.keys(d).length, 12);
  const timer = d.TIMER;
  const [one, two] = timer.works[0].tasks;
  assert.deepEqual(
    [one.agent, two.agent, two.category],
    ["oracle", "sisyphus-junior", "quick"],
  );
  assert.deepEqual(
    timer.calls.filter((c) => c.name === "subagent").map((c) => c.child),
    [one.id, two.id],
  );
  assert.ok(
    one.start >= 0 &&
      one.end - one.start >= 1000 &&
      one.end <= two.start &&
      two.end - two.start >= 1000,
  );
  assert.equal(two.end, timer.works[0].ms);
  assert.match(
    timer.completed[0],
    /BOULDER COMPLETE:[\s\S]*1 DESIGN: \d+.*\n- 2 CODE: \d+/,
  );
  for (const [key, v] of Object.entries(d)) {
    assert.equal(
      v.completed.length,
      ["TIMER", "DONE", "CHECKOUT", "TREE"].includes(key) ? 1 : 0,
      key,
    );
    assert.equal(v.works.filter((w) => w.notified).length, v.completed.length);
    assert.ok(v.turns.length && v.turns.every((t) => t === "completed"));
    assert.ok(v.progress <= 3);
  }
});
test("Atlas respects changed plans, parent ownership, stop and workspace boundaries", () => {
  const d = release("work-0.6.2");
  assert.equal(d.OPEN.calls[1].target, d.OPEN.calls[0].child);
  assert.equal(d.OPEN.calls[1].child, d.OPEN.works[0].tasks[0].id);
  assert.deepEqual(
    Object.keys(d).filter((k) => d[k].resumed > 0),
    ["OPEN"],
  );
  assert.equal(d.RENAME.works[0].tasks.length, 0);
  assert.equal(d.STOP.works[0].status, "paused");
  for (const k of ["BLOCK", "HOOK", "EMPTY", "BADTREE"])
    assert.equal(d[k].progress, 0);
  for (const k of ["HOOK", "BADTREE"]) assert.deepEqual(d[k].works, []);
  assert.ok(d.FORGE.progress > 0);
  assert.equal(
    d.TREE.works.find((w) => w.location === ".").tasks[0].agent,
    "oracle",
  );
  assert.equal(
    d.TREE.works.find((w) => w.location === "alternate").status,
    "completed",
  );
  assert.equal(d.CHECKOUT.works[0].location, ".agents/worktrees/qa");
});
test("native slash skills deduplicate within one message, preserve later requests and honor explicit Oracle dispatch", () => {
  const d = release("slash-0.6.2");
  assert.equal(Object.keys(d).length, 14);
  assert.deepEqual(d.DIRECT.models, [["omo-think", "high"]]);
  assert.deepEqual(d.DUPLICATE.injected, ["qa-slash"]);
  assert.deepEqual(d.REOPEN.injected, ["qa-slash", "qa-slash"]);
  assert.deepEqual(d.REOPEN.turns, ["completed", "completed"]);
  assert.equal(d.CHILD.child.parent, d.CHILD.id);
  assert.equal(d.CHILD.delegated, true);
  assert.equal(d.CHILD.reachedModel, true);
  assert.deepEqual(d.CHILD.injected, []);
});
test("disabled automatic skills neither override the native model nor suppress native or explicit skills", () => {
  const d = release("slash-0.6.2");
  for (const k of [
    "OFF",
    "HOOK",
    "CHILDOFF",
    "EXCLUDED",
    "WRAPPED",
    "FENCED",
    "UNKNOWN",
    "SKIPLOAD",
  ]) {
    assert.ok(!d[k].delegated && !d[k].reachedModel && !d[k].child, k);
    assert.deepEqual(d[k].injected, [], k);
    for (const model of d[k].models)
      assert.deepEqual(model, ["omo-fixture", null], k);
  }
  assert.equal(d.NATIVE.nativeBody, true);
  assert.deepEqual(d.NATIVE.injected, ["qa-real"]);
  assert.equal(d.TOOL.reachedModel, true);
  assert.deepEqual(d.TOOL.calls, [
    { name: "skill", error: false, excluded: false },
  ]);
  assert.deepEqual(d.SKIPLOAD.calls, [
    { name: "subagent", error: true, excluded: true },
  ]);
});

test("size order stops early or hands off to native compaction, including the DSH Messages adapter", () => {
  const rows = release("pruning-0.6.2");
  for (const key of ["BIGGEST", "ANTHROPIC", "WIRE"]) {
    assert.deepEqual(rows[key].changes, [{ index: 1, mode: "native" }]);
    assert.equal(rows[key].summaries, 0);
  }
  for (const key of ["PARTIAL", "WIREREPEAT"]) {
    assert.deepEqual(
      rows[key].changes.map((x) => x.index),
      [1, 0],
    );
    assert.equal(rows[key].summaries, 1);
  }
  for (const key of [
    "MISSING",
    "EQUAL",
    "BYPASS",
    "WIREUNKNOWN",
    "WIREOFF",
    "WIREHOOK",
  ]) {
    assert.deepEqual(
      rows[key].changes.map((x) => x.index),
      [0, 1],
    );
    assert.equal(rows[key].summaries, 1);
  }
  for (const key of [
    "WIRE",
    "WIREREPEAT",
    "WIREUNKNOWN",
    "WIREHOOK",
    "WIREOFF",
  ]) {
    const w = rows[key].wire;
    assert.equal(w.path, "/v1/messages");
    assert.equal(w.checkpoint, key !== "WIRE");
    assert.deepEqual(
      w.codes,
      Array(key === "WIREREPEAT" ? 2 : 1).fill("CONTEXT_WINDOW_EXCEEDED"),
    );
  }
});
test("DSH sends ordered image references, rendered PDF and JSON to the fixed read-only child", () => {
  const { data, children } = release("visual-0.6.2");
  assert.equal(Object.keys(data).length, 24);
  assert.equal(Object.keys(children).length, 7);
  assert.deepEqual(children.MULTI.dimensions, [
    [1, 1],
    [2, 1],
    [1, 2],
    [3, 2],
  ]);
  assert.deepEqual(children.PDF.dimensions, [[360, 180]]);
  assert.ok(children.JSON.json && children.MIXED.json);
  for (const [key, child] of Object.entries(children)) {
    assert.ok(child.prompt && child.role);
    assert.equal(child.parent, data[key].id);
    if (key === "CHILDFAIL") {
      assert.deepEqual(child.turns, ["error"]);
      assert.equal(data[key].failed, true);
    } else {
      assert.deepEqual(child.turns, ["completed"]);
      assert.equal(data[key].delegate, child.id);
      assert.equal(data[key].failed, false);
    }
  }
});
test("look_at never creates children for forbidden or malformed inputs, and is absent when disabled", () => {
  const { data, children } = release("visual-0.6.2");
  for (const key of ["NOCHILD", "NOTOOL", "OFF"]) {
    assert.equal(data[key].exposed, false);
    assert.deepEqual(data[key].names, []);
  }
  for (const [key, r] of Object.entries(data)) {
    if (r.exposed && !children[key]) assert.equal(r.failed, true);
    if (key.startsWith("DENY")) assert.equal(children[key], undefined);
  }
});

test("ULW triggers two distinct native child ids per actual trigger, and never reuses a child on reboot", () => {
  const { parents, children } = release("ulw-0.6.2");
  assert.equal(Object.keys(parents).length, 21);
  assert.equal(children.length, 26);
  assert.equal(new Set(children.map((c) => c.id)).size, 26);
  for (const [k, parent] of Object.entries(parents)) {
    const owned = children.filter((c) => c.parent === parent.id);
    assert.equal(owned.length, parent.summaries.length * 2, k);
    assert.deepEqual(
      owned.map((c) => c.id).sort(),
      parent.links.map((l) => l.id).sort(),
    );
  }
  assert.equal(parents.DOUBLE.links.length, 4);
  for (const k of ["OFF", "NOKEY", "NOHOOK", "PLANNER", "CODE", "NORMAL"])
    assert.deepEqual(parents[k].links, []);
  for (const k of ["DENY", "LIMIT", "FEW"])
    assert.deepEqual(parents[k].turns, ["error"]);
});
test("ULW routing respects explicit network prohibitions, native capacity, models and failure results", () => {
  const { parents, children } = release("ulw-0.6.2");
  for (const k of ["ONLINE", "MIRROR"])
    assert.deepEqual(
      parents[k].links.map((x) => x.role),
      ["librarian", "oracle"],
    );
  for (const k of ["NEGATIVE", "PAIR", "SERIAL", "CUSTOM", "AUTO", "DUP"])
    assert.deepEqual(
      parents[k].links.map((x) => x.role),
      ["explore", "oracle"],
    );
  const window = (k) =>
    children.filter((c) => c.key === k).sort((a, b) => a.start - b.start);
  assert.ok(window("SERIAL")[1].start >= window("SERIAL")[0].end);
  assert.ok(window("PAIR")[1].start < window("PAIR")[0].end);
  assert.deepEqual(
    window("MODELS")
      .map((c) => c.reasoningEffort)
      .sort(),
    ["low", "medium"],
  );
  assert.equal(parents.FAILED.links[1].reason, "error");
});
test("comment checker only warns for eligible successful edits and deduplicates notices", () => {
  const r = release("comments-0.6.2");
  assert.equal(Object.keys(r).length, 10);
  for (const [k, v] of Object.entries(r)) {
    assert.equal(
      v.warnings,
      ["DEFAULT", "CUSTOM", "REPEAT"].includes(k) ? 1 : 0,
    );
    assert.equal(v.custom, ["CUSTOM", "REPEAT"].includes(k));
    assert.equal(v.failed, ["FAIL", "DENY"].includes(k) ? 1 : 0);
  }
});

test("cold DSH profile cleanup retains ambiguous teams and all native logs", () =>
  checkOrphan(release("orphan-0.6.2")));
test("DSH primary, subagent and all use the same registry across UI, permissions and ULW", () => {
  const rows = release("modes-0.6.2");
  assert.equal(rows.REOPEN.role, "off");
  assert.equal(rows.REOPEN.RETURNRetirements, 1);
  assert.equal(rows.REOPEN.NEXTRetirements, 1);
  assert.equal(rows.OFF.OFFRetirements, 0);
  assert.equal(rows.PRIMARY.errors, 1);
  assert.deepEqual(rows.ULW.children.map((c) => c.role).sort(), [
    "explore",
    "metis",
  ]);
  assert.equal(rows.ALL.request.effort, "high");
  assert.equal(rows.READONLY.request.write, false);
  assert.equal(rows.READONLY.request.delegate, false);
  const screen = release("ui-modes-0.6.2");
  assert.equal(screen.rows, 12);
  assert.deepEqual(screen.options, [
    "关闭 OMO",
    "Sisyphus",
    "Hephaestus",
    "Prometheus",
    "Oracle",
    "资料核验",
  ]);
  assert.deepEqual(screen.colors, {
    sisyphus: "rgb(18, 52, 86)",
    oracle: "rgb(51, 102, 153)",
    inspector: "rgb(119, 68, 17)",
    off: null,
  });
  assert.equal(screen.afterReload, "off");
});

test("the optional native model patch restores DeepSeek on OFF, then reopens GPT and two more GLM children", () => {
  const { sessions } = release("switch-0.6.2");
  const root = sessions.find((s) => !s.parent);
  assert.equal(sessions.length, 5);
  assert.equal(new Set(sessions.map((s) => s.id)).size, 5);
  const main = { provider: "rt-openai", model: "gpt-6.2-sol-reverse" };
  assert.deepEqual(root.requests, [
    main,
    { provider: "ylzrt", model: "deepseek-v4-flash", reasoningEffort: "high" },
    main,
  ]);
  assert.deepEqual(root.turns, ["completed", "completed", "completed"]);
  for (const marker of ["OMO_TEST_ULW_PAIR", "OMO_TEST_ULW_AGAIN"]) {
    const children = sessions.filter(
      (s) => s.parent === root.id && s.markers.includes(marker),
    );
    assert.deepEqual(children.map((c) => c.role).sort(), ["explore", "oracle"]);
    for (const c of children)
      assert.deepEqual(c.requests, [
        { provider: "ylzrt", model: "GLM-5.3-Flash", reasoningEffort: "low" },
      ]);
  }
});
