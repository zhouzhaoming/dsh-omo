import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { TRUNCATE_CONFIG } from "../dist/upstream.js";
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
const { pruneLargest, truncationTarget } =
  await import("../src/host/truncation.ts");
hooks.deregister();
test("upstream half-window goal needs actual over-limit counts", () => {
  assert.equal(TRUNCATE_CONFIG.maxTruncateAttempts, 20);
  assert.equal(
    truncationTarget("prompt is too long: 6030 tokens > 5200 maximum"),
    13720,
  );
  assert.equal(
    truncationTarget(
      "400: This model's maximum context length is 5200 tokens. However, your messages resulted in 6030 tokens.",
    ),
    13720,
  );
  assert.equal(
    truncationTarget("prompt is too long: 6000 tokens > 5111 maximum"),
    (6000 - 2555) * 4,
  );
  for (const text of [
    undefined,
    null,
    "context_length_exceeded",
    "prompt is too long: 6030 tokens > 0 maximum",
    "prompt is too long: 5111 tokens > 5111 maximum",
    "This model's maximum context length is 10000 tokens. However, your messages resulted in 400 tokens.",
    "prompt is too long: 90071992547409930001 tokens > 2900 maximum",
  ])
    assert.equal(truncationTarget(text), undefined, text);
});
function fake(sizes, target, prior = 0) {
  const rows = sizes.map((n, i) => ({
    type: "tool/result",
    data: {
      message: {
        isError: n < 0,
        toolCallId: String(i),
        content: [{ type: "text", text: "x".repeat(Math.abs(n)) }],
      },
    },
  }));
  const logs = [];
  const measureContent = (blocks) => blocks[0].text.length;
  const session = {
    surface: { nodes: rows.keys() },
    eventAt: (i) => rows[i],
    deriveEventMessage: (e) => e.data.message,
    append: (type, data, options) => logs.push({ type, data, options }),
  };
  const pruner = {
    measureContent,
    pruneContent: (blocks) =>
      measureContent(blocks) > 600
        ? [{ type: "text", text: "k".repeat(110) }]
        : null,
  };
  const result = pruneLargest(
    session,
    { estimateMessage: (m) => measureContent(m.content) },
    pruner,
    (m) => Object.freeze(m),
    target,
    prior,
  );
  const ids = [];
  while (logs.length) {
    const price = logs.shift(),
      replacement = logs.shift();
    assert.equal(price.type, "compaction/prune");
    const [i] = price.data.shadowedSeqs;
    assert.equal(price.data.shadowedTokenCount, sizes[i]);
    assert.equal(replacement.type, "tool/result");
    assert.deepEqual(replacement.options.sourceEventSeqs, [i]);
    assert.equal(replacement.data.message.toolCallId, String(i));
    assert.equal(replacement.data.message.content[0].text.length, 110);
    assert.equal(rows[i].data.message.content[0].text.length, sizes[i]);
    ids.push(i);
  }
  return { ids, ...result };
}
test("size order stops at measured savings and ignores failures and host-ineligible outputs", () => {
  assert.deepEqual(fake([-5000, 600, 1400, 1800], 1690), {
    ids: [3],
    count: 1,
    saved: 1690,
    sufficient: true,
  });
  assert.deepEqual(fake([-5000, 600, 1400, 1800], 1691), {
    ids: [3, 2],
    count: 2,
    saved: 2980,
    sufficient: true,
  });
  assert.deepEqual(fake([1500, 1500, 600], 3000), {
    ids: [0, 1],
    count: 2,
    saved: 2780,
    sufficient: false,
  });
});
test("repeated overflows share a per-turn budget and cannot trigger an endless retry", () => {
  assert.deepEqual(fake([1300, 1500], 1700, 19), {
    ids: [1],
    count: 1,
    saved: 1390,
    sufficient: false,
  });
  assert.deepEqual(fake([1300, 1500], 1700, 20), {
    ids: [],
    count: 0,
    saved: 0,
    sufficient: false,
  });
});
