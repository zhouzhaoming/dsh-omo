import { strict as assert } from "node:assert";
import { join, basename } from "node:path";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
const home = join(tmpdir(), "dsh-omo-qa-plan");
const root = join(home, "sessions");
const states = JSON.parse(
  readFileSync(join(home, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const records = readdirSync(root, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")
  .map((f) =>
    zstdDecompressSync(readFileSync(join(root, f)))
      .toString()
      .trim()
      .split("\n")
      .map(JSON.parse),
  );
const l = records.find((l) => states[l[0].id]?.planFile === "example.md");
assert.ok(l);
const id = l[0].id;
assert.equal(states[id].role, "atlas");
const history = l
  .filter(
    (e) =>
      e.type === "user/message" &&
      ["user", "dsh-omo"].includes(e.data.source?.kind),
  )
  .map((e) => {
    const s = e.data.content[0].text;
    return {
      source: e.data.source.kind,
      progress:
        s.match(
          /Progress: (\d+\/\d+ completed, \d+ open, \d+ blocked)\./,
        )?.[1] ?? null,
      next: s.match(/Next: ((?:2|F1)\. OMO_TEST_[A-Z_]+)/)?.[1] ?? null,
      stopped: s === "OMO_TEST_PLAN_STOP",
    };
  });
assert.deepEqual(
  history.map((h) => h.progress?.slice(0, 3) ?? null),
  ["1/4", "1/4", "2/4", "2/4", null, "3/4"],
);
assert.equal(history[4].stopped, true);
assert.equal(history[5].next, null);
const rejected = records.flatMap((l) =>
  l
    .filter((e) => e.type === "command/done" && e.data.kind === "error")
    .map((e) => e.data.text),
);
assert.ok(rejected.some((t) => t.includes("唯一的计划名称")));
assert.ok(rejected.some((t) => t.includes("工作区内")));
const logs = {
  session: id,
  role: states[id].role,
  file: states[id].planFile,
  history,
  deniedAmbiguous: true,
  deniedTraversal: true,
};
writeFileSync(
  "review/plan-evidence.json",
  JSON.stringify(logs, null, 2) + "\n",
);
console.log(
  id,
  logs.role,
  logs.file,
  "plan resume, stop, blocked tasks and ambiguous plans verified",
);
