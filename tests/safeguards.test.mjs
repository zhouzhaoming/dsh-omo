import test from "node:test";
import assert from "node:assert/strict";
import { Config } from "../src/host/schema.ts";
import { toolPermission } from "../src/host/permissions.ts";
import {
  incompleteLocalSearch,
  nativeToolGuide,
  sandboxDenial,
  sandboxFailureGuide,
  workspaceGrantFailed,
} from "../src/host/native-tools.ts";
test("native discovery advice follows the available tools and real DSH search errors", () => {
  const timeout = "Error: tool call timed out after 30000ms";
  assert.match(nativeToolGuide(["glob"]), /Even \* and \*\.ts recurse/);
  assert.doesNotMatch(nativeToolGuide(["read"]), /DSH glob/);
  for (const name of ["glob", "grep"]) {
    const clipped = name + " produced more raw output than the subprocess seam retained within the 20000000-byte cap; narrow pattern, path, or include and retry";
    assert.ok(incompleteLocalSearch(name, timeout));
    assert.ok(incompleteLocalSearch(name, clipped));
    assert.ok(!incompleteLocalSearch(name, "No matches found"));
    assert.ok(!incompleteLocalSearch(name, "file.ts: " + timeout));
    assert.ok(!incompleteLocalSearch(name, "Error: Access denied"));
  }
  assert.ok(!incompleteLocalSearch("web_search", timeout));
  assert.ok(!incompleteLocalSearch("pwsh", timeout));
  assert.match(sandboxFailureGuide, /Reconcile groups and missing values/);
});
test("only a confirmed native workspace grant failure trips the turn guard", () => {
  const body = String.raw`Error: sandbox-local: windows-acl workspace grant failed: Win32Error: SetNamedSecurityInfoW failed (Win32 5): grantWrite(D:\path (work)\项目). The command did not run; check workspace.`;
  assert.ok(workspaceGrantFailed("pwsh", body));
  assert.ok(workspaceGrantFailed("bash", body.slice(7)));
  const wrapped = "Error: code run failed (worker-exit): " + body.slice(7);
  assert.ok(workspaceGrantFailed("cua_run_code", wrapped));
  assert.ok(!workspaceGrantFailed("pwsh", wrapped));
  assert.ok(!workspaceGrantFailed("cua_run_code", "worker output: " + wrapped));
  assert.ok(!workspaceGrantFailed("cua_run_code", "code run failed (worker-exit): timeout"));
  assert.ok(!workspaceGrantFailed("read", body));
  assert.ok(!workspaceGrantFailed("pwsh", "stderr: " + body));
  assert.ok(!workspaceGrantFailed("pwsh", body.split(" The command")[0]));
  assert.ok(!workspaceGrantFailed("pwsh", "Error: Access denied (Win32 5)"));
  assert.ok(!workspaceGrantFailed("pwsh", "approval denied"));
  assert.match(nativeToolGuide(["pwsh", "read"]), /native file tools/);
  assert.doesNotMatch(nativeToolGuide(["pwsh"]), /native file tools/);
});
test("a local code runner cannot re-prompt to repair an unavailable workspace", () => {
  const failed = new Set(["work"]);
  for (const name of ["pwsh", "bash", "cua_run_code"]) {
    for (const prior of ["allow", "ask"])
      assert.equal(sandboxDenial(name, prior, failed, "work")?.kind, "deny");
    for (const prior of ["deny", "cancel"])
      assert.equal(sandboxDenial(name, prior, failed, "work"), undefined);
    assert.equal(sandboxDenial(name, "ask", failed, "elsewhere"), undefined);
    assert.equal(sandboxDenial(name, "ask", undefined, "work"), undefined);
  }
  for (const name of ["read", "skill", "univer_import", "subagent", "write"])
    assert.equal(sandboxDenial(name, "ask", failed, "work"), undefined);
});
test("the optional DSH terminal respects both role policies and tool availability", () => {
  const tools = [
    "terminal_open",
    "terminal_read",
    "terminal_send",
    "terminal_list",
    "terminal_close",
  ];
  for (const name of [
    ...tools,
    "terminal_signal",
    "user_terminal_list",
    "user_terminal_read",
  ]) {
    assert.equal(toolPermission({ bash: "deny" }, name), "deny");
    assert.equal(toolPermission({ bash: "ask" }, name), "ask");
    assert.equal(
      toolPermission({ bash: { "*": "allow" } }, name, {
        text: "not a whole command",
      }),
      "deny",
    );
  }
  assert.doesNotMatch(nativeToolGuide(tools.slice(1)), /terminal_open/);
  assert.match(nativeToolGuide(tools), /terminal_open/);
});
import {
  detectThinkKeyword,
  isAlreadyHighVariant,
  detectRepetitiveToolUse,
  resolveCircuitBreakerSettings,
  recordToolCall,
  isSimpleFileReadCommand,
  injectGitMasterConfig,
} from "../dist/upstream.js";
test("consecutive tool guard uses argument identity, not property order, and unknown inputs break the streak", () => {
  const limits = resolveCircuitBreakerSettings();
  assert.deepEqual(limits, {
    enabled: true,
    maxToolCalls: 4000,
    consecutiveThreshold: 20,
  });
  let win;
  for (let i = 1; i <= 20; i++) {
    win = recordToolCall(
      win,
      "read",
      limits,
      i % 2
        ? { file: "a", flags: [{ a: 1, b: 2 }] }
        : { flags: [{ b: 2, a: 1 }], file: "a" },
    );
    assert.equal(detectRepetitiveToolUse(win).triggered, i === 20);
  }
  assert.equal(recordToolCall(win, "read", limits, null).consecutiveCount, 1);
  assert.equal(
    recordToolCall(win, "read", limits, { file: "b" }).consecutiveCount,
    1,
  );
  assert.equal(
    recordToolCall(win, "write", limits, { file: "a", flags: [{ a: 1, b: 2 }] })
      .consecutiveCount,
    1,
  );
});
test("think mode ignores code, preserves high variants and detects multilingual text", () => {
  for (const keyword of ["ultrathink", "考虑", "思考", "думай", "réfléchir"])
    assert.ok(detectThinkKeyword(keyword));
  assert.ok(!detectThinkKeyword("thinker `think` \n```ts\n// 思考\n```"));
  assert.ok(isAlreadyHighVariant("vendor/test-high"));
  assert.ok(!isAlreadyHighVariant("vendor/test"));
});
test("the original read guidance excludes pipes, flags, and compound commands", () => {
  for (const command of ["cat a", "head -n 20 a", "tail a"])
    assert.ok(isSimpleFileReadCommand(command));
  for (const command of [
    "cat a | tail",
    "cat a && echo x",
    "cat -A a",
    "head a b",
  ])
    assert.ok(!isSimpleFileReadCommand(command));
});
test("Git prompt assembly is idempotent with native Windows environment syntax", () => {
  const values = {
    commit_footer: "Project footer",
    include_co_authored_by: false,
    git_env_prefix: "PROJECT_REVIEW=1",
  };
  const prompt = injectGitMasterConfig("git text", values, "powershell");
  assert.ok(prompt.includes("$env:PROJECT_REVIEW="));
  assert.ok(prompt.includes("Project footer"));
  assert.ok(!prompt.includes("Co-authored-by:"));
  assert.equal(injectGitMasterConfig(prompt, values, "powershell"), prompt);
  assert.equal(
    injectGitMasterConfig("git text", {
      commit_footer: false,
      include_co_authored_by: false,
      git_env_prefix: "",
    }),
    "git text",
  );
  assert.throws(() =>
    injectGitMasterConfig("git text", {
      git_env_prefix: "A=1; echo unexpected",
    }),
  );
  assert.throws(() => Config({ gitMaster: { gitEnvPrefix: "A=1; exit" } }));
  assert.throws(() => Config({ circuitBreaker: { maxToolCalls: 5 } }));
  assert.throws(() => Config({ circuitBreaker: { consecutiveThreshold: 4 } }));
});
