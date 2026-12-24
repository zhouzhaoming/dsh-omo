import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-hashline-[a-f0-9]{8}$/);
const fixture = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const dir = join(home, "sessions"),
  rows = {};
for (const file of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...events] = zstdDecompressSync(
    fs.readFileSync(join(dir, file)),
  )
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const key = JSON.stringify(get("user/message")).match(
    /OMO_TEST_HASH_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !rows[key]);
  const requests = fixture.filter(
    (r) =>
      ["OMO_TEST_HASH_" + key, "OMO_TEST_ANCHORS_" + key].includes(r.tag) &&
      r.tools.length,
  );
  const results = get("tool/result");
  const records = get("tool/call").map((c) => {
    const result = results.find((r) => r.message.toolCallId === c.callId);
    const assistant = get("assistant/message")
      .flatMap((m) => (m.message ?? m).content ?? [])
      .find((b) => b.id === c.callId);
    assert.equal(assistant.arguments, c.arguments);
    const args = JSON.parse(c.arguments),
      raw = result.message.content.map((c) => c.text).join("");
    return {
      name: c.name,
      error: result.message.isError ? raw.split("\n")[0].slice(0, 105) : null,
      ...(c.name === "read"
        ? {
            anchors: [...raw.matchAll(/^(\d+#\w\w)\|/gm)].map((m) => m[1]),
            lines: result.meta?.lines?.length,
            truncated: /line truncated/.test(raw),
          }
        : {}),
      ...(c.name === "edit"
        ? {
            old: args.old_string,
            updated: args.new_string,
            diffs: result.meta?.diffs?.length ?? 0,
          }
        : {}),
      ...(c.name === "write" ? { notice: raw } : {}),
    };
  });
  const contents = fs.readFileSync(
    join(header.cwd, key === "WRITE" ? "created.txt" : key + ".txt"),
    "utf8",
  );
  const expected =
    key === "LONG"
      ? "A".repeat(10000)
      : key === "WRITE"
        ? "one\ntwo"
        : (key === "BATCH"
            ? "start\nfirst\nnew\n}\nafter\nlast\n"
            : key === "WINDOW"
              ? "first\nmiddle\nlast\n"
              : "first\n" +
                (key === "STALE"
                  ? "new"
                  : ["HOOK", "DEFAULT", "OFF", "LITERAL"].includes(key)
                    ? "literal"
                    : "second") +
                "\n}\nlast\n"
          ).replaceAll("\n", "\r\n");
  assert.equal(contents, expected, key);
  rows[key] = {
    session: header.id,
    turns: get("turn/end").map((t) => t.reason.kind),
    schema: [...new Set(requests.map((r) => r.hash_fields))],
    records,
    bytes: Buffer.byteLength(contents),
  };
}
assert.equal(Object.keys(rows).length, 14);
for (const [k, row] of Object.entries(rows)) {
  const enabled = !["OFF", "HOOK", "DEFAULT"].includes(k);
  assert.deepEqual(row.schema, [enabled], k);
  assert.deepEqual(
    row.turns,
    ["BATCH", "HOOK", "OFF"].includes(k)
      ? ["completed", "completed"]
      : ["completed"],
    k,
  );
  for (const item of row.records.filter((r) => r.name === "read")) {
    assert.equal(item.error, null);
    assert.equal(
      item.anchors.length,
      enabled && k !== "LONG" ? item.lines : 0,
      k,
    );
  }
  for (const edit of row.records.filter((r) => r.name === "edit" && !r.error))
    assert.ok(edit.diffs > 0, k);
}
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
assert.equal(rows.BATCH.records[2].lines, 6);
assert.deepEqual(rows.WINDOW.records[0].anchors, ["2#BB", "3#RZ"]);
assert.equal(rows.WINDOW.records[1].old, "\nsecond\n}\n");
assert.equal(rows.WINDOW.records[1].updated, "\nmiddle\n");
assert.ok(rows.LONG.records[0].truncated);
assert.match(rows.WRITE.records[0].notice, /2 lines written/);
for (const [key, reason] of Object.entries({
  STALE: /Read this exact/,
  GUESS: /mismatch/,
  PARTIAL: /boundary/,
  MIXED: /combine/,
  READONLY: /Prometheus/,
  DENY: /permission denied/,
}))
  assert.match(rows[key].records.at(-1).error, reason);
fs.writeFileSync(
  join(home, "hashline.json"),
  JSON.stringify(rows, null, 2) + "\n",
);
console.log(
  "Verified native hashline edit, scopes, approvals, Windows line endings, stale anchors and restart",
  Object.keys(rows).length,
);
