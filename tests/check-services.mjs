import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { basename, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";

const dir = resolve(process.argv[2]);
if (
  !/^dsh-omo-qa-services-[0-9a-f]{8}$/.test(basename(dir)) ||
  resolve(tmpdir(), basename(dir)) !== dir
)
  throw Error("Expected an isolated service test home");
const checkPublic = process.argv.includes("--public");
const list = (folder) =>
  fs.readdirSync(folder, { recursive: true }).map((name) => join(folder, name));
const events = (l, type) => l.filter((e) => e.type === type).map((e) => e.data);
const sessions = list(join(dir, "sessions"))
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")
  .map((f) =>
    zstdDecompressSync(fs.readFileSync(f))
      .toString()
      .trim()
      .split("\n")
      .map(JSON.parse),
  );
const scenario = (key) => {
  const l = sessions.find((l) =>
    JSON.stringify(events(l, "user/message")).includes("OMO_TEST_" + key),
  );
  assert.equal(l[0].cwd, join(dir, "work"));
  assert.equal(events(l, "turn/end").at(-1).reason.kind, "completed");
  assert.ok(
    events(l, "request/header").every(
      (h) => h.header.config.provider === "omo-fixture",
    ),
  );
  assert.ok(
    JSON.stringify(events(l, "system/message")).includes("DSH integration:"),
  );
  const answers = events(l, "tool/result").map((r) => r.message);
  const calls = events(l, "tool/call").map(({ name, callId }) => {
    const answer = answers.find((a) => a.toolCallId === callId);
    return {
      name,
      failed: !!answer.isError,
      text: answer.content.map((c) => c.text ?? "").join("\n"),
    };
  });
  return { id: l[0].id, calls };
};
const sha = (input) => createHash("sha256").update(input).digest("hex");
const results = {};
if (process.argv.includes("--terminal-denial")) {
  const deny = scenario("TERMINAL_DENIED");
  assert.deepEqual(
    deny.calls.map((c) => c.name),
    ["terminal_open"],
  );
  assert.ok(deny.calls[0].failed);
  assert.match(deny.calls[0].text, /OMO permission denied: terminal_open/);
  results.terminalDenial = { session: deny.id, denyGuard: true };
}
if (process.argv.includes("--terminal")) {
  const flow = scenario("TERMINAL_FLOW"),
    deny = scenario("TERMINAL_DENIED");
  assert.deepEqual(
    flow.calls.map((c) => c.name),
    [
      "terminal_open",
      "terminal_send",
      "terminal_send",
      "terminal_list",
      "terminal_read",
      "terminal_close",
      "terminal_list",
    ],
  );
  assert.ok(flow.calls.every((c) => !c.failed));
  assert.match(flow.calls[2].text, /OMO_VALUE_42/);
  assert.match(flow.calls[3].text, /omo-shell.*running/);
  assert.match(flow.calls[4].text, /OMO_VALUE_42/);
  assert.match(flow.calls[5].text, /closed terminal session/);
  assert.match(flow.calls[6].text, /no terminal sessions/);
  assert.equal(deny.calls.length, 1);
  assert.ok(deny.calls[0].failed);
  assert.match(deny.calls[0].text, /OMO permission denied: terminal_open/);
  results.terminal = {
    session: flow.id,
    deniedSession: deny.id,
    actions: flow.calls.map((c) => c.name),
    persistentValue: 42,
    closed: true,
    denyGuard: true,
  };
}
const board = scenario("TASK_BOARD");
assert.deepEqual(
  board.calls.map((c) => c.name.replace("team_task_", "")),
  [
    "create",
    "create",
    "update",
    "list",
    "get",
    "update",
    "update",
    "update",
    "get",
    "update",
    "update",
    "list",
  ],
);
const entries = board.calls.map((c) =>
  c.failed ? c.text : JSON.parse(c.text),
);
assert.match(entries[2], /unfinished dependencies/);
assert.match(entries[6], /stale team task/);
assert.equal(entries[0].id, "task-1");
assert.equal(entries[1].ready, false);
assert.equal(entries[3].tasks.length, 2);
assert.equal(entries[4].revision, 1);
assert.equal(entries[5].status, "in_progress");
assert.equal(entries[7].status, "completed");
assert.equal(entries[8].ready, true);
assert.equal(entries[9].status, "in_progress");
assert.equal(entries[10].status, "completed");
assert.equal(entries[11].tasks.length, 2);
assert.ok(
  entries[11].tasks.every((t) => t.status === "completed" && t.revision === 3),
);
results.board = {
  session: board.id,
  tools: board.calls.map((c) => (c.failed ? "!" : "") + c.name),
  blockedClaimRejected: true,
  staleRevisionRejected: true,
  completed: entries[11].tasks.map(({ id, status, revision }) => ({
    id,
    status,
    revision,
  })),
};
const frame = scenario("LARGE_FRAME");
assert.equal(frame.calls[0].name, "read_image");
assert.match(frame.calls[0].text, /1024x512 px/);
const input = fs
  .readFileSync(join(dir, "fixture.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse)
  .find((r) => r.tag === "OMO_TEST_LARGE_FRAME" && r.image_input);
assert.ok(input);
const files = list(join(dir, "cache", "attachments", "request-images")).filter(
  (file) => fs.statSync(file).isFile(),
);
assert.equal(files.length, 1);
const image = fs.readFileSync(files[0]);
let dimensions;
if (image[0] === 255 && image[1] === 216) {
  for (let offset = 2; offset + 9 < image.length && image[offset] === 255; ) {
    if ([192, 193, 194].includes(image[offset + 1])) {
      dimensions = [
        image.readUInt16BE(offset + 7),
        image.readUInt16BE(offset + 5),
      ];
      break;
    }
    offset += 2 + image.readUInt16BE(offset + 2);
  }
} else dimensions = input.image_sizes[0];
assert.deepEqual(dimensions, [256, 128]);
results.image = {
  session: frame.id,
  original: [1024, 512],
  requested: dimensions,
  requestImageMaxDimension: 256,
  received: true,
  encodedBytes: image.length,
};
if (process.argv.includes("--lsp")) {
  const parent = scenario("LSP_PARENT");
  const child = scenario("LSP_CHILD");
  const reader = scenario("LSP_READER");
  const sub = sessions.find((l) => l[0].id === child.id);
  assert.equal(sub[0].parentSession, reader.id);
  const tools = [
    ...new Set(
      events(sub, "request/header").flatMap((h) =>
        h.header.tools
          .map((t) => t.name)
          .filter((name) => name.startsWith("mcp__lsp__")),
      ),
    ),
  ].sort();
  assert.deepEqual(
    tools,
    [
      "diagnostics",
      "find_references",
      "goto_definition",
      "prepare_rename",
      "status",
      "symbols",
    ].map((name) => "mcp__lsp__" + name),
  );
  for (const item of [parent, child]) {
    const answers = item.calls.filter((c) => c.name.startsWith("mcp__lsp__"));
    assert.equal(answers.length, 2);
    assert.ok(answers.every((c) => !c.failed));
    assert.match(
      answers.find((c) => c.name.endsWith("goto_definition")).text,
      /sample\.ts:1:\d+/i,
    );
    assert.match(
      answers.find((c) => c.name.endsWith("diagnostics")).text,
      /2322|not assignable/i,
    );
  }
  const content = fs.readFileSync(join(dir, "work", "sample.ts"), "utf8");
  assert.equal(
    content.trim().replaceAll("\r", ""),
    "const testString: string = 32;\nexport const testValue = testString;",
  );
  results.lsp = {
    regular: parent.id,
    parent: reader.id,
    explore: child.id,
    available: tools,
    foundDefinition: true,
    diagnosedInvalidAssignment: true,
    fileUnchanged: true,
  };
}
if (checkPublic) {
  const remote = scenario("CONNECTED_READ");
  const proof = remote.calls
    .filter((c) => c.name.startsWith("mcp__"))
    .map((c) => {
      assert.equal(c.failed, false, c.name);
      assert.match(c.text, /typescript/i);
      assert.ok(
        !/rate limit exceeded|missing api key|not authorized/i.test(c.text),
      );
      return { name: c.name, characters: c.text.length, sha256: sha(c.text) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  assert.deepEqual(
    proof.map((c) => c.name),
    [
      "mcp__context7__query-docs",
      "mcp__context7__resolve-library-id",
      "mcp__grep_app__searchGitHub",
      "mcp__websearch__web_search_exa",
    ],
  );
  results.publicMcp = { session: remote.id, queries: proof };
}
fs.writeFileSync(
  join(dir, "service-evidence.json"),
  JSON.stringify(results, null, 2) + "\n",
);
console.log(
  "Validated DSH board, request image dimensions" +
    (checkPublic ? ", 4 public MCP results" : ""),
);
