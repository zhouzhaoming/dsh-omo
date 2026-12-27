import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-pruning-[a-f0-9]{8}$/);
const out = {};
const requests = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const reopened = requests.filter(
  (r) => r.tag === "OMO_TEST_CONTEXT_REOPEN" && r.omo,
);
assert.equal(reopened.filter((r) => r.duplicate_marker && r.retained_outputs === 1).length, 2);
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...ev] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  const get = (t) => ev.filter((e) => e.type === t);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_PRUNE_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !Object.hasOwn(out, key));
  const original = get("tool/result").filter(
    (e) => e.surfaceOp?.op !== "replace",
  );
  const prices = get("compaction/prune");
  const calls = get("tool/call");
  assert.equal(calls.length, 2, key);
  assert.equal(original.length, 2, key);
  assert.deepEqual(
    original.map((x) => x.data.message.toolCallId),
    calls.map((x) => x.data.callId),
  );
  for (const e of original) {
    assert.ok(!e.data.message.isError);
    if (key === "REUSE" && e === original[1]) {
      assert.match(e.data.message.content[0].text, /^This result is identical/);
      continue;
    }
    assert.ok(
      e.data.message.content[0].text.includes(
        "Line 350 OMO synthetic test record.",
      ),
    );
  }
  const changes = prices.map((e) => {
    const r = ev.find((x) => x.seq === e.seq + 1);
    assert.equal(r.type, "tool/result");
    assert.deepEqual(r.sourceEventSeqs, e.data.shadowedSeqs);
    assert.ok(e.data.shadowedTokenCount > 0);
    const index = original.findIndex((x) => x.seq === r.surfaceOp.startSeq);
    assert.ok(index !== -1);
    assert.equal(r.surfaceOp.startSeq, r.surfaceOp.endSeq);
    assert.equal(r.data.message.toolCallId, calls[index].data.callId);
    const message = r.data.message.content[0].text;
    assert.ok(
      message.length < original[index].data.message.content[0].text.length,
    );
    const mode = message.includes("tool result middle pruned")
      ? "native"
      : message === "[…]"
        ? "off"
        : message === "[Duplicate tool result pruned]"
          ? "minimal"
          : message.startsWith("[Duplicate tool result pruned: read.")
            ? "detailed"
            : "unknown";
    assert.notEqual(mode, "unknown");
    return { index, mode };
  });
  let wire;
  if (key.startsWith("WIRE")) {
    const fixtures = requests.filter(
      (r) => r.wire && r.tag === "OMO_TEST_PRUNE_" + key,
    );
    assert.ok(fixtures.length >= 4, key);
    assert.ok(
      fixtures.every(
        (r) => r.wire === "/v1/messages" && r.model === "omo-wire",
      ),
      key,
    );
    const failures = get("assistant/attempt").map(
      (e) =>
        e.data.stream.findLast((f) => f.chunk?.type === "finish").chunk.reason
          .failure,
    );
    assert.equal(
      fixtures.filter((r) => r.overflow).length,
      failures.length,
      key,
    );
    for (const f of failures) {
      assert.equal(f.status, 400);
      assert.equal(f.code, "CONTEXT_WINDOW_EXCEEDED");
      assert.match(f.message, /prompt is too long/);
    }
    assert.ok(
      get("request/header").every(
        (e) => e.data.header.config.model === "omo-wire",
      ),
    );
    const final = fixtures.at(-1);
    assert.ok(!final.overflow && final.pruned, key);
    assert.equal(final.checkpoint, key !== "WIRE", key);
    wire = {
      path: final.wire,
      model: final.model,
      codes: failures.map((f) => f.code),
      pruned: final.pruned,
      checkpoint: final.checkpoint,
    };
  }
  out[key] = {
    wire,
    session: header.id,
    changes,
    errors: get("assistant/attempt").length,
    summaries: get("compaction/end").length,
    turns: get("turn/end").map((e) => e.data.reason.kind),
  };
}
fs.writeFileSync(
  join(home, "pruning.json"),
  JSON.stringify(out, null, 2) + "\n",
);
assert.equal(Object.keys(out).length, 28);
const native = [
  { index: 0, mode: "native" },
  { index: 1, mode: "native" },
];
for (const [k, x] of Object.entries(out)) {
  assert.deepEqual(
    x.turns,
    ["ON", "REUSE"].includes(k) ? ["completed", "completed"] : ["completed"],
    k,
  );
  const fallback = [
    "WIREUNKNOWN",
    "WIREHOOK",
    "WIREOFF",
    "MISSING",
    "BYPASS",
    "EQUAL",
    "PROTECTED",
    "RECENT",
    "DISABLED",
    "STRATEGY",
    "HOOK",
    "OFF",
  ].includes(k);
  assert.equal(
    x.errors,
    ["WIREREPEAT", "REPEAT"].includes(k)
      ? 2
      : ["TRUNCATOR", "NORMAL", "ALL"].includes(k)
        ? 0
        : 1,
    k,
  );
  if (k === "PARTIAL" || k === "WIREREPEAT") {
    assert.equal(x.summaries, 1);
    assert.deepEqual(x.changes, native.slice().reverse());
    continue;
  }
  if (k === "BIGGEST" || k === "ANTHROPIC" || k === "WIRE") {
    assert.equal(x.summaries, 0);
    assert.deepEqual(x.changes, native.slice(1));
    continue;
  }
  assert.equal(x.summaries, fallback || k === "REPEAT" ? 1 : 0, k);
  if (fallback || k === "ALL" || k === "AGGRESSIVE")
    assert.deepEqual(x.changes, native, k);
  else if (k === "NORMAL" || k === "TRUNCATOR")
    assert.deepEqual(x.changes, [], k);
  else {
    assert.deepEqual(
      x.changes[0],
      {
        index: k === "REUSE" ? 1 : 0,
        mode: k === "SILENT" ? "off" : k === "MINIMAL" ? "minimal" : "detailed",
      },
      k,
    );
    if (k === "REPEAT") assert.deepEqual(x.changes.slice(1), native.slice(1));
    else assert.equal(x.changes.length, 1, k);
  }
}
console.log(
  "Verified duplicate selection, protected steps and tools, host fallback and price/replacement pairs",
);
