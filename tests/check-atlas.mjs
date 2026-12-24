import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-atlas-[a-f0-9]{8}$/);
const rows = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const out = {},
  children = [];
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
  const users = get("user/message"),
    tag = JSON.stringify(users).match(/OMO_TEST_(?:AUDIT|VERDICT)_[A-Z]+/)?.[0];
  assert.ok(tag);
  const key = tag.split("_").at(-1);
  const req = rows.filter((r) => r.tag === tag && r.omo);
  assert.ok(req.length > 0, tag);
  const env = [...new Set(req.map((x) => x.omo_env))];
  const turns = get("turn/end").map((e) => e.data.reason.kind);
  if (header.parentSession) {
    children.push({
      session: header.id,
      parent: header.parentSession,
      key,
      env,
      turns,
    });
    continue;
  }
  const lastTitle = get("session/title").at(-1)?.data;
  out[key] = {
    session: header.id,
    env,
    turns,
    titles: get("session/title")
      .filter((e) => e.data.title.includes("[fallback:"))
      .map((e) => e.data.title.split("[fallback: ").at(-1)),
    pinned:
      lastTitle?.title === "Pinned QA title" &&
      lastTitle.source.kind === "user",
    requests: req.map((r) => r.model),
  };
}
fs.writeFileSync(
  join(home, "atlas.json"),
  JSON.stringify({ data: out, children }, null, 2) + "\n",
);
assert.equal(Object.keys(out).length, 9);
assert.equal(children.length, 3);
for (const k of ["TITLE", "TITLEOFF", "TITLEUSER"]) {
  assert.deepEqual(out[k].turns, ["error", "completed"]);
  assert.deepEqual(out[k].requests, ["omo-think", "gpt-5.5-omo-test"]);
  assert.deepEqual(
    out[k].titles,
    k === "TITLE" ? ["omo-fixture/gpt-5.5-omo-test medium]"] : [],
  );
}
assert.ok(out.TITLEUSER.pinned);
for (const key of ["ENV", "FORGE", "NOENV", "LIB", "LIBOFF", "OTHER"])
  assert.deepEqual(
    out[key].env,
    ["NOENV", "LIBOFF"].includes(key) ? [0] : [1],
    key,
  );
for (const c of children) {
  assert.deepEqual(c.env, c.key === "LIB" ? [1] : [0]);
  assert.equal(c.parent, out[c.key].session);
  assert.deepEqual(c.turns, ["completed"]);
}
for (const key of ["LIB", "LIBOFF", "OTHER"])
  assert.equal(children.filter((c) => c.key === key).length, 1);
console.log(
  "Verified automatic titles and prompt environment",
  Object.keys(out).length,
  children.length,
);
