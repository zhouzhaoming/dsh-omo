import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-lineage-[a-f0-9]{8}$/);
const data = {};
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...ev] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  const get = (t) => ev.filter((e) => e.type === t).map((e) => e.data);
  const tags = JSON.stringify(get("user/message"))
    .match(/OMO_TEST_(LINK_[A-Z]+|ERROR)/g)
    ?.map((tag) => tag.replace(/^OMO_TEST_(LINK_)?/, ""));
  assert.ok(tags?.length);
  const key = tags[0];
  assert.ok(!Object.hasOwn(data, key), key);
  const calls = get("tool/call"),
    results = get("tool/result");
  data[key] = {
    session: header.id,
    parent: header.parentSession,
    tags,
    turns: get("turn/end").map((x) => x.reason.kind),
    requests: get("request/header").map((h) => [
      h.header.config.model,
      h.header.config.reasoningEffort ?? null,
    ]),
    calls: calls.map((c) => {
      const args = JSON.parse(c.arguments),
        out = results.find((r) => r.message.toolCallId === c.callId)?.message;
      assert.ok(out);
      const body = out.content.map((x) => x.text).join("\n");
      return {
        tool: c.name,
        target: args.subagent_type ?? args.session_id,
        returned: body.match(/session_id: ([a-f0-9-]{36})/)?.[1],
        rejected: !!out.isError,
        denied: body.includes("未找到可续接"),
      };
    }),
  };
}
fs.writeFileSync(
  join(home, "lineage.json"),
  JSON.stringify(data, null, 2) + "\n",
);
const { ROOT, FIRST, SECOND, NEST, GRANDCHILD, ERROR, FOREIGN } = data;
for (const c of [FIRST, SECOND, NEST, ERROR])
  assert.equal(c.parent, ROOT.session);
assert.equal(GRANDCHILD.parent, NEST.session);
assert.notEqual(FIRST.session, SECOND.session);
assert.deepEqual(
  ROOT.calls.slice(0, 4).map((c) => c.target),
  ["oracle", "oracle", "reviewer", "oracle"],
);
for (const c of [FIRST, SECOND])
  assert.deepEqual(c.requests[0], ["omo-think", "high"]);
if (process.argv[3] === "inspect") {
  console.log(
    JSON.stringify({
      root: ROOT.session,
      first: FIRST.session,
      second: SECOND.session,
      failed: ERROR.session,
    }),
  );
} else {
  assert.equal(Object.keys(data).length, 7);
  assert.deepEqual(FIRST.turns, ["completed", "completed"]);
  assert.deepEqual(SECOND.turns, ["completed", "completed"]);
  assert.deepEqual(SECOND.tags, ["SECOND", "AGAIN"]);
  assert.ok(FIRST.tags.includes("MORE") && !SECOND.tags.includes("MORE"));
  assert.deepEqual(ERROR.turns, ["error", "completed"]);
  assert.ok(ERROR.tags.includes("RECOVERED"));
  assert.deepEqual(ROOT.turns, [
    "completed",
    "completed",
    "completed",
    "completed",
  ]);
  assert.equal(ROOT.calls[4].returned, FIRST.session);
  assert.equal(ROOT.calls[5].returned, ERROR.session);
  assert.equal(ROOT.calls.length, 8);
  assert.equal(ROOT.calls.slice(6).filter((c) => c.rejected).length, 1);
  assert.equal(
    ROOT.calls.slice(6).filter((c) => c.returned === SECOND.session).length,
    1,
  );
  assert.ok(FOREIGN.calls[0].rejected && FOREIGN.calls[0].denied);
  assert.equal(FOREIGN.calls[0].target, FIRST.session);
  console.log(
    "Verified sibling Oracle sessions, native grandchild, cold resume, retry after failure and foreign rejection",
  );
}
