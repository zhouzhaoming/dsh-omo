import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-inputs-[a-f0-9]{8}$/);
const dir = join(root, "sessions"),
  cases = {};
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((x) => basename(x) === "session.v4.jsonl.zstd")) {
  const events = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const header = events[0];
  assert.equal(header.cwd, join(root, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_INPUT_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !cases[key]);
  const [call] = get("tool/call"),
    answer = get("tool/result")[0].message;
  assert.equal(answer.toolCallId, call.callId);
  assert.equal(get("tool/call").length, 1);
  const args = JSON.parse(call.arguments);
  const assistant = get("assistant/message")
    .flatMap((m) => (m.message ?? m).content ?? [])
    .find((b) => b.type === "tool-call");
  assert.equal(assistant.id, call.callId);
  assert.equal(assistant.arguments, call.arguments);
  const value = answer.content.map((c) => c.text).join("\n");
  cases[key] = {
    session: header.id,
    turns: get("turn/end").map((t) => t.reason.kind),
    name: call.name,
    failed: !!answer.isError,
    ...(args.questions
      ? {
          options: args.questions[0].options,
          pending: JSON.parse(value).pending,
        }
      : {
          prefixed: args.command.startsWith("$env:CI="),
          prefixes: args.command.split("$env:CI=").length - 1,
          warning: get("user/message").filter(
            (m) =>
              m.source.kind === "dsh-omo" &&
              m.source.form === "notice" &&
              m.content.some((c) =>
                c.text?.includes("is an interactive command that may hang"),
              ),
          ).length,
          quoted: value.includes("text; git --version"),
          env: value.includes("QA_GIT_ENV_0_never"),
          literal: value.includes("git in text"),
          denied: value.includes("permission denied: pwsh"),
        }),
  };
}
fs.writeFileSync(
  join(root, "inputs.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 17);
for (const [k, row] of Object.entries(cases)) {
  assert.deepEqual(row.turns, ["completed"], k);
  assert.equal(row.failed, ["POLICY", "BLOCK"].includes(k), k);
  if (row.options) {
    assert.equal(row.pending, true);
    assert.equal(row.name, "ask_user_question");
    assert.equal(row.options[0].description, "Full choice A");
  } else {
    assert.equal(row.name, "pwsh");
    const env = ["GIT", "CHAIN", "MULTILINE", "ALLOW"].includes(k);
    assert.equal(row.prefixed, env, k);
    assert.equal(row.prefixes, Number(env), k);
    assert.equal(row.warning, Number(k === "WARNING"), k);
    if (env) assert.ok(row.env, k);
  }
}
assert.equal(cases.ASK.options[0].label, "123456789012345678901234567...");
assert.equal(
  cases.LABEL.options[0].label,
  "123456789012345678901234567890123456 alpha",
);
assert.deepEqual(
  cases.COLLIDE.options.map((x) => x.label),
  [
    "123456789012345678901234567890123456 alpha",
    "123456789012345678901234567890123456 beta",
  ],
);
assert.ok(cases.GIT.env && cases.PLAIN.literal && cases.POLICY.denied);
assert.ok(cases.TEXT.quoted && cases.BLOCK.denied);
console.log(
  "Verified DSH question labels, original call identities, shell environment and command policies",
  Object.keys(cases).length,
);
