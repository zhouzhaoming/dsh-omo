// Export just the three synthetic DSH requests, never user sessions or raw prompts.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = join(tmpdir(), "dsh-omo-qa-plan");
const id = "session-0154b6de-485d-4fdd-9ed7-388ff96d33ef";
const file = readdirSync(join(root, "sessions"), { recursive: true }).find(
  (p) => p.includes(id) && p.endsWith("session.v4.jsonl.zstd"),
);
const session = zstdDecompressSync(readFileSync(join(root, "sessions", file)))
  .toString()
  .trim()
  .split("\n")
  .map(JSON.parse);
const events = (type) =>
  session.filter((e) => e.type === type).map((e) => e.data);
assert.equal(session[0].id, id);
const commands = events("command/run")
  .slice(-3)
  .map((c) => c.name);
assert.deepEqual(commands, ["omo-wake", "omo", "omo"]);
const outcomes = events("command/done").slice(-3);
assert.deepEqual(
  outcomes.map((e) => e.kind),
  ["error", "success", "success"],
);
assert.match(outcomes[0].text, /限制了子智能体委派/);
assert.deepEqual(
  outcomes.slice(1).map((e) => e.text),
  ["atlas", "off"],
);
const headers = events("request/header").map((h) => h.header.config);
const messages = events("system/message").map((e) => JSON.stringify(e.message));
const received = readFileSync(join(root, "fixture.jsonl"), "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .map(JSON.parse)
  .filter((r) => r.tag?.startsWith("OMO_TEST_SWITCH_") && r.tools.length);
assert.equal(received.length, 3);
const values = headers.map((h, index) => {
  const r = received[index];
  assert.deepEqual(
    [r.model, r.effort, r.temperature, r.maxTokens],
    [h.model, h.reasoningEffort ?? null, h.temperature ?? null, h.maxTokens],
  );
  assert.equal(r.omo, messages[index].includes("DSH integration:"));
  assert.equal(r.omo, index !== 2);
  return {
    tag: r.tag,
    ...h,
    omo: r.omo,
    retired: messages[index].includes("OMO disabled."),
  };
});
assert.ok(values[2].retired && !messages[2].includes("ULTRAWORK MODE ENABLED"));
writeFileSync(
  "review/release/ui-controls.json",
  JSON.stringify(
    {
      id,
      commands,
      outcomes: outcomes.map(({ kind, text }) => ({ kind, text })),
      values,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Matched role changes, denied command and OFF against the 3 native requests.",
);
