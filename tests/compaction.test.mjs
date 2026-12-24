import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { COMPACTION_CONTEXT_PROMPT } from "../dist/upstream.js";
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
const { compact, summaryPrompt } = await import("../src/host/compaction.ts");
hooks.deregister();
const model = {
  provider: "existing",
  model: "summary",
  reasoningEffort: "high",
};
const options = {
  model,
  validate: async () => {},
  current: () => true,
  context: () => COMPACTION_CONTEXT_PROMPT,
  warn: assert.fail,
};
const make = () => ({
  purpose: "compaction",
  provider: "native",
  model: "main",
  messages: [
    Object.freeze({
      role: "user",
      content: Object.freeze([{ type: "text", text: "DSH" }]),
    }),
  ],
});
async function* next() {
  yield "native";
}
test("summary uses the original eight sections once, keeps the frozen DSH instruction and avoids changing the chat route", async () => {
  const request = make(),
    history = request.messages;
  for (let i = 0; i < 2; i++)
    assert.deepEqual(await Array.fromAsync(compact(request, next, options)), [
      "native",
    ]);
  assert.equal(history[0].content.length, 1);
  assert.equal(request.messages.length, 1);
  assert.equal(request.messages[0].content.length, 2);
  assert.deepEqual(request.messages[0].content[0], history[0].content[0]);
  assert.equal(request.messages[0].content[1].text, COMPACTION_CONTEXT_PROMPT);
  assert.equal(COMPACTION_CONTEXT_PROMPT.match(/^## \d\./gm).length, 8);
  for (const k of Object.keys(model)) assert.equal(request[k], model[k]);
});
test("native task history uses upstream limits, isolates running and settled state and omits old entries", () => {
  const children = Array.from({ length: 23 }, (_, i) => ({
    id: "id-" + i,
    role: "oracle",
    label: "example\ncontinued",
    running: i === 22,
  }));
  const result = summaryPrompt(
    "parent",
    children,
    new Map([
      ["id-22", "completed"],
      ["id-21", "error"],
    ]),
  );
  assert.equal(result.match(/ task_id: /g).length, 20);
  assert.match(result, /3 older delegated sessions omitted/);
  assert.match(result, /\(running\).*id-22/);
  assert.match(result, /\(error\).*id-21/);
  assert.ok(!result.includes("example\ncontinued"));
  assert.equal(
    summaryPrompt("other", [], new Map()),
    COMPACTION_CONTEXT_PROMPT,
  );
});
test("switch-off and abort during asynchronous validation cannot apply a stale role or send cancelled requests", async () => {
  const stale = make();
  await Array.fromAsync(
    compact(stale, next, { ...options, current: () => false }),
  );
  assert.deepEqual(stale, make());
  const ctrl = new AbortController(),
    req = { ...make(), signal: ctrl.signal };
  await assert.rejects(
    Array.fromAsync(
      compact(req, assert.fail, {
        ...options,
        validate: async () => ctrl.abort(),
      }),
    ),
    { name: "AbortError" },
  );
  assert.equal(req.model, "main");
});
test("unknown effort inherits native model and keeps the summary context", async () => {
  const req = make(),
    warnings = [];
  await Array.fromAsync(
    compact(req, next, {
      ...options,
      validate: async () => {
        throw Error("unknown");
      },
      warn: (m) => warnings.push(m),
    }),
  );
  assert.equal(warnings.length, 1);
  assert.equal(req.model, "main");
  assert.equal(req.provider, "native");
  assert.equal(req.messages[0].content[1].text, COMPACTION_CONTEXT_PROMPT);
});
