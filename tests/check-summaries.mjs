import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";

const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-summaries-[a-f0-9]{8}$/);
const records = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
const requests = records(fs.readFileSync(join(home, "fixture.jsonl"), "utf8"));
const dir = join(home, "sessions"),
  data = {};
const native = ["omo-fixture", null];
const expected = {
  DEFAULT: native,
  ROUTE: ["omo-think", "high"],
  EFFORT: ["omo-think", "low"],
  BAD: native,
  UNKNOWN: native,
  HOOK: ["omo-think", "high"],
  OFF: native,
  CHILD: ["omo-think", "high"],
  ORACLE: ["gpt-5.5-omo-test", "medium"],
  REOPEN: ["omo-think", "high"],
  MODEL: ["gemini-local-fixture", null],
};
const route = (r) => [r.model, r.effort ?? null];
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [h, ...events] = records(
    zstdDecompressSync(fs.readFileSync(join(dir, file))).toString(),
  );
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_SUMMARY_([A-Z]+)/,
  )?.[1];
  assert.ok(Object.hasOwn(expected, key) && !data[key], key);
  const summaries = get("compaction/summary");
  const turns = get("turn/end").map((t) => t.reason.kind);
  const tags = key === "REOPEN" ? ["REOPEN", "AGAIN"] : [key];
  assert.deepEqual(
    turns,
    tags.map(() => "completed"),
    key,
  );
  assert.equal(get("assistant/attempt").length, tags.length, key);
  assert.equal(summaries.length, tags.length, key);
  assert.deepEqual(
    get("compaction/end").map((x) => x.compactionId),
    summaries.map((x) => x.compactionId),
  );
  assert.deepEqual(
    get("compaction/start").map((x) => x.compactionId),
    summaries.map((x) => x.compactionId),
  );
  assert.equal(!!h.parentSession, key === "ORACLE");
  const primary = get("request/header").map((r) => [
    r.header.config.model,
    r.header.config.reasoningEffort ?? null,
  ]);
  assert.ok(primary.length > 0);
  for (const model of primary) assert.deepEqual(model, native, key);
  const entries = tags.map((tag, i) => {
    const req = requests.filter((r) => r.tag === "OMO_TEST_SUMMARY_" + tag);
    const summary = req.filter((r) => r.summary);
    assert.equal(summary.length, 1, tag);
    const r = summary[0];
    const event = summaries[i];
    assert.ok(event.llmStreamCall && event.shadowedTokenCount > 0);
    assert.ok(
      event.summary[0].text.includes(
        "OMO_TEST_SUMMARY_" + tag + " OMO_LOCAL_CHECKPOINT",
      ),
    );
    assert.equal(event.provider, "omo-fixture");
    assert.equal(event.model, r.model);
    assert.deepEqual(route(r), expected[key], key);
    const inject = !["OFF", "HOOK"].includes(key);
    assert.deepEqual(
      r.summary_sections,
      inject ? Array.from("12345678") : [],
      tag,
    );
    assert.equal(r.summary_count, Number(inject));
    const later = req.slice(req.indexOf(r) + 1);
    assert.ok(
      later.some((v) => v.checkpoint && v.tools.length),
      tag,
    );
    for (const x of req.filter((x) => !x.summary)) {
      assert.deepEqual(route(x), native);
      assert.equal(x.summary_count, 0);
    }
    return {
      id: event.compactionId,
      route: route(r),
      sections: r.summary_sections.length,
      delegates: r.summary_tasks,
      continued: true,
    };
  });
  data[key] = { id: h.id, parent: h.parentSession, turns, entries, primary };
}
assert.deepEqual(Object.keys(data).sort(), Object.keys(expected).sort());
assert.equal(data.ORACLE.parent, data.CHILD.id);
for (const [key, row] of Object.entries(data))
  for (const e of row.entries)
    assert.deepEqual(e.delegates, key === "CHILD" ? [data.ORACLE.id] : [], key);
fs.writeFileSync(
  join(home, "summaries.json"),
  JSON.stringify(data, null, 2) + "\n",
);
console.log(
  "Verified native compaction routing, effort, delegation, recovery and isolation across 11 DSH sessions",
);
