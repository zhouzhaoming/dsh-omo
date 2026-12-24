import test from "node:test";
import assert from "node:assert/strict";
import { Config } from "../src/host/schema.ts";
import { toolPermission } from "../src/host/permissions.ts";
import { nativeToolGuide } from "../src/host/native-tools.ts";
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
