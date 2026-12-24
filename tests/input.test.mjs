import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Config } from "../src/host/schema.ts";
import {
  controlsForSkills,
  omoSkills,
  skillGesture,
  userSkillNames,
  skillTarget,
} from "../src/host/skill-config.ts";
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    return next(spec, ctx);
  },
});
const { adaptInputs, inputFor, interactiveWarning } =
  await import("../src/host/tool-input.ts");
hooks.deregister();
const catalog = [
  {
    name: "debugging",
    description: "Debug",
    template: "Fix this",
    metadata: { origin: "upstream" },
  },
];
test("skill overrides keep DSH metadata, filters and the distinction between unset and empty permissions", () => {
  const defs = Config({
    skillDefinitions: {
      debugging: { metadata: { type: "core" }, argumentHint: "file" },
      extra: { template: "Custom", allowedTools: [] },
    },
  }).skillDefinitions.get();
  const skills = omoSkills({ skillDefinitions: defs }, catalog);
  assert.equal(skills.length, 2);
  assert.deepEqual(skills[0].metadata, {
    origin: "upstream",
    type: "core",
    argumentHint: "file",
  });
  assert.equal(skills[0].description, "Debug file");
  assert.equal(controlsForSkills([defs.debugging]).allowedTools, undefined);
  assert.deepEqual(controlsForSkills([defs.extra]).allowedTools, []);
  assert.equal(
    omoSkills(
      {
        skillDefinitions: defs,
        enabledSkills: ["debugging"],
        disabledSkills: ["debugging"],
      },
      catalog,
    ).length,
    0,
  );
  assert.deepEqual(
    controlsForSkills([
      { allowedTools: ["read", "glob"] },
      { allowedTools: ["glob", "grep"] },
    ]).allowedTools,
    ["glob"],
  );
  assert.throws(() =>
    controlsForSkills([
      { model: { provider: "a", model: "x" } },
      { model: { provider: "a", model: "x", reasoningEffort: "high" } },
    ]),
  );
});
test("slash deduplication is local to a single request and ignores quoted template text", () => {
  assert.deepEqual([...userSkillNames("/qa /qa /qa-two")], ["qa", "qa-two"]);
  assert.deepEqual([...userSkillNames("/qa")], ["qa"]);
  assert.deepEqual(
    [...userSkillNames("~~~\n/qa demo\n~~~\n /qa-two")],
    ["qa-two"],
  );
  assert.deepEqual([...userSkillNames("```md\n/qa demo\n```")], []);
  assert.deepEqual([...userSkillNames("```\n/qa demo")], []);
  assert.deepEqual([...userSkillNames("see ` /qa example ` or /go")], ["go"]);
  assert.equal(
    skillGesture("/qa <auto-slash-command> /qa </auto-slash-command>"),
    undefined,
  );
  assert.deepEqual(
    [...userSkillNames("<auto-slash-command> /qa </auto-slash-command>")],
    [],
  );
});
test("skill routes are explicit and do not impersonate other main agents", () => {
  const settings = { roles: {}, categories: {} };
  assert.deepEqual(skillGesture(" /qa-check  work\nmore"), {
    name: "qa-check",
    args: "work\nmore",
  });
  assert.equal(skillGesture("please run /qa-check"), undefined);
  assert.equal(
    skillTarget({ agent: "oracle", subtask: true }, "atlas", settings),
    "oracle",
  );
  assert.throws(() =>
    skillTarget({ agent: "oracle" }, "atlas", {
      ...settings,
      roles: { oracle: { disabled: true } },
    }),
  );
  assert.throws(() => skillTarget({ agent: "atlas" }, "sisyphus", settings));
  assert.throws(() => skillTarget({ subtask: true }, "sisyphus", settings));
});
test("labels retain answer identity on ambiguous truncation and surrogate boundaries", () => {
  const tool = "ask_user_question";
  const args = (...labels) =>
    JSON.stringify({
      questions: [{ id: "qa", options: labels.map((label) => ({ label })) }],
    });
  const long = "12345678901234567890123456789012345";
  const ambiguous = args(long + "A", long + "B"),
    split = args("a".repeat(26) + "🌳 hello");
  assert.equal(inputFor(tool, ambiguous, []), ambiguous);
  assert.equal(inputFor(tool, split, []), split);
  assert.equal(
    inputFor(tool, args(long), ["question-label-truncator"]),
    args(long),
  );
  assert.equal(inputFor(tool, args(long), []), args(long.slice(0, 27) + "..."));
  assert.equal(inputFor(tool, "{", []), "{");
});
test("shell adaptation is idempotent and retains native command matching and non-git calls", () => {
  const raw = JSON.stringify({ command: "git --version" });
  for (const cmd of ["pwsh", "bash"]) {
    const changed = inputFor(cmd, raw, []);
    assert.notEqual(raw, changed);
    assert.equal(inputFor(cmd, changed, []), changed);
    assert.equal(inputFor(cmd, raw, ["non-interactive-env"]), raw);
    assert.equal(inputFor(cmd, raw, [], { bash: { "git *": "deny" } }), raw);
  }
  assert.equal(
    inputFor("pwsh", '{"command":"Write-Output git"}', []),
    '{"command":"Write-Output git"}',
  );
  assert.match(interactiveWarning("git add -p"), /interactive command/);
  assert.equal(interactiveWarning("git status"), "");
});
test("compound Git defaults preserve shell literals, disabled hooks and scoped allow/ask/deny decisions", () => {
  for (const shell of ["pwsh", "bash"]) {
    for (const command of [
      "echo ok; git status",
      "true && git diff",
      "git.exe --version",
      "echo done\ngit --version",
      "(git status)",
      "echo ok | git --version",
      "& git --version",
    ]) {
      const raw = JSON.stringify({ command });
      const prefixed = inputFor(shell, raw, []);
      assert.notEqual(prefixed, raw, command);
      assert.equal(inputFor(shell, prefixed, []), prefixed);
      assert.equal(inputFor(shell, raw, ["non-interactive-env"]), raw);
      assert.equal(
        inputFor(shell, raw, [], { bash: { "*": "allow", other: "deny" } }),
        prefixed,
      );
      for (const policy of [
        { [command]: "deny" },
        { [command]: "ask" },
        { "*": "deny", [command]: "allow" },
      ])
        assert.equal(inputFor(shell, raw, [], { bash: policy }), raw);
    }
    for (const command of [
      "echo 'a; git status'",
      'echo "x || git diff"',
      "echo done # git --version",
      "echo 'git'",
      "gitgui",
      "git.execonfig",
      "git-test --all",
      "echo git",
    ]) {
      const raw = JSON.stringify({ command });
      assert.equal(inputFor(shell, raw, []), raw, command);
    }
  }
});
test("interleaved stream deltas and final tool call agree; interrupted calls are not rewritten", async () => {
  const delta = {
    type: "tool-call-delta",
    id: "a",
    name: "pwsh",
    index: 1,
    argumentsDelta: '{"command":',
  };
  const rest = {
    ...delta,
    name: undefined,
    argumentsDelta: '"git --version"}',
  };
  const block = {
    type: "block-end",
    index: 1,
    block: {
      type: "tool-call",
      id: "a",
      name: "pwsh",
      arguments: delta.argumentsDelta + rest.argumentsDelta,
    },
  };
  const other = {
    ...delta,
    id: "b",
    name: "read",
    index: 2,
    argumentsDelta: "{}",
  };
  const finish = { type: "finish", reason: "tool-calls" };
  const chunks = await Array.fromAsync(
    adaptInputs([delta, other, rest, block, finish], []),
  );
  assert.equal(chunks[0], other);
  assert.equal(chunks[1].argumentsDelta, chunks[2].block.arguments);
  assert.equal(chunks[2].block.id, delta.id);
  assert.equal(chunks.at(-1), finish);
  assert.deepEqual(await Array.fromAsync(adaptInputs([delta, finish], [])), [
    delta,
    finish,
  ]);
});
