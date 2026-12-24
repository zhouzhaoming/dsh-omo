import fs from "node:fs";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";
const root = resolve(process.argv[2]);
assert.match(basename(root), /^dsh-omo-qa-gateway-[a-f0-9]{8}$/);
const lines = (s) => s.trim().split(/\r?\n/).map(JSON.parse);
const requests = lines(fs.readFileSync(join(root, "fixture.jsonl"), "utf8"));
const dir = join(root, "sessions"),
  cases = {};
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((x) => basename(x) === "session.v4.jsonl.zstd")) {
  const [header, ...ev] = lines(
    zstdDecompressSync(fs.readFileSync(join(dir, f))).toString(),
  );
  assert.equal(header.cwd, join(root, "work"));
  const key = JSON.stringify(ev.filter((e) => e.type === "user/message")).match(
    /OMO_TEST_GATEWAY_([A-Z]+)/,
  )?.[1];
  assert.ok(key && !cases[key]);
  const events = requests.filter((q) => q.gateway === key);
  for (const e of events) {
    assert.equal(e.session, header.id);
    assert.equal(e.marker, "synthetic");
    assert.ok(e.project && e.scope && e.same);
    assert.deepEqual(e.fields, [
      "context",
      "event",
      "instruction",
      "projectName",
      "projectPath",
      "sessionId",
      "text",
      "timestamp",
    ]);
  }
  const file = join(root, "work", key + ".out");
  cases[key] = {
    session: header.id,
    turns: ev
      .filter((e) => e.type === "turn/end")
      .map((e) => e.data.reason.kind),
    events: events.map(({ event, method, instruction }) => ({
      event,
      method,
      instruction,
    })),
    command: fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, "utf8"))
      : null,
  };
}
fs.writeFileSync(
  join(root, "gateway.json"),
  JSON.stringify(cases, null, 2) + "\n",
);
assert.equal(Object.keys(cases).length, 13);
for (const [key, r] of Object.entries(cases)) {
  assert.deepEqual(r.turns, ["completed"], key);
  const template = "start session-start in work for " + r.session;
  const start = {
    event: "session-start",
    method: "POST",
    instruction: template,
  };
  const expected =
    key === "TWICE"
      ? [start, { event: "stop", method: "POST", instruction: "finished stop" }]
      : key === "DIRECT"
        ? [
            {
              event: "session.created",
              method: "PUT",
              instruction: "direct session.created",
            },
          ]
        : ["TIMEOUT", "REJECT", "ALIAS"].includes(key)
          ? [start]
          : [];
  assert.deepEqual(r.events, expected, key);
  assert.deepEqual(
    r.command,
    key === "COMMAND" ? [r.session, template] : null,
    key,
  );
}
console.log(
  "Verified 13 native DSH gateway routes, alias precedence, task permissions and disabled profiles",
);
