import assert from "node:assert/strict";
import { basename, join, resolve } from "node:path";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-skillmcp-[a-f0-9]{8}$/);
const logs = join(home, "sessions");
const journal = readFileSync(join(home, "operations.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const roles = JSON.parse(
  readFileSync(join(home, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const data = {};
const hidden = ["DISABLED", "EXCLUDED", "SKILL", "ROLE", "OFF"];
const errors = {
  NOADAPTER: /no prompts\/get/,
  ERROR: /QA_MCP_FAIL/,
  OBJECT: /JSON object/,
  MULTI: /exactly one/,
  UNBOUND: /not declared/,
  PERMISSION: /permission denied/i,
  DENY: /关闭|unknown tool/,
  LIMIT: /does not allow tool/,
  FOREIGN: /CDP endpoint/,
  UNKNOWN: /not connected/,
  READONLY: /read-only/,
};
const success = [
  "TOOL",
  "STRING",
  "RESOURCE",
  "PROMPT",
  "GREP",
  "NOMATCH",
  "INVALID",
  "DOT",
  "CDP",
  "CHILD",
  "REOPEN",
];
for (const f of readdirSync(logs, { recursive: true }).filter(
  (f) => basename(f) === "session.v4.jsonl.zstd",
)) {
  const [h, ...events] = zstdDecompressSync(readFileSync(join(logs, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  const get = (type) =>
    events.filter((e) => e.type === type).map((e) => e.data);
  const matched = JSON.stringify(get("user/message")).match(
    /OMO_TEST_(SKILLMCP|MCPKID)_([A-Z]+)/,
  );
  assert.ok(matched);
  const key = matched[2];
  const parent = ["CHILD", "READONLY"].includes(key) && !h.parentSession;
  const label = parent ? key + "Parent" : key;
  assert.ok(!Object.hasOwn(data, label), label);
  const visible = get("request/header")[0].header.tools.some(
    (t) => t.name === "skill_mcp",
  );
  assert.equal(visible, !hidden.includes(key), label);
  const turns = get("turn/end").map((t) => t.reason.kind);
  assert.deepEqual(
    turns,
    key === "REOPEN" ? ["completed", "completed"] : ["completed"],
  );
  const calls = get("tool/call");
  assert.deepEqual(
    calls.map((c) => c.name),
    hidden.includes(key)
      ? []
      : parent
        ? ["subagent"]
        : turns.map(() => "skill_mcp"),
    label,
  );
  const responses = get("tool/result").map((e) => e.message);
  assert.equal(responses.length, calls.length);
  const answers = responses.map((r, i) => {
    assert.equal(r.toolCallId, calls[i].callId);
    const body = r.content.map((c) => c.text).join("\n");
    assert.equal(
      !!r.isError,
      !parent && !!errors[key],
      key + " " + body.slice(0, 180),
    );
    if (parent) return "delegated";
    if (errors[key]) assert.match(body, errors[key], label);
    else if (key === "RESOURCE") {
      assert.match(body, /QA_MCP_RESOURCE_OK/);
      assert.match(body, /binary resource/);
      assert.doesNotMatch(body, /YmluYXJ5LXByaXZhdGU=/);
    } else if (key === "NOMATCH")
      assert.equal(body, "[grep] No lines matched pattern: not present");
    else if (key === "GREP") {
      assert.match(body, /QA_SECOND_LINE/);
      assert.doesNotMatch(body, /QA_MCP_TOOL_OK/);
    } else {
      assert.match(body, /QA_MCP_TOOL_OK/);
      assert.ok(JSON.parse(body).structuredContent.ok);
    }
    return body;
  });
  const role = roles[h.id];
  if (h.parentSession) {
    assert.equal(role.role, "oracle");
    assert.equal(role.parent, h.parentSession);
    assert.equal(h.delegationDepth, 1);
  }
  data[label] = {
    id: h.id,
    parent: h.parentSession,
    role: role?.role,
    visible,
    turns,
    answers,
  };
}
assert.deepEqual(
  Object.keys(data).sort(),
  [
    ...hidden,
    ...Object.keys(errors),
    ...success,
    "CHILDParent",
    "READONLYParent",
  ].sort(),
);
for (const key of ["CHILD", "READONLY"])
  assert.equal(data[key].parent, data[key + "Parent"].id);
assert.deepEqual(
  journal.map((j) => j.key).sort(),
  [...success, "REOPEN", "ERROR"].sort(),
);
for (const row of journal) {
  const { key } = row;
  if (key === "RESOURCE") {
    assert.equal(row.method, "resources/read");
    assert.equal(row.uri, "docs://qa");
    continue;
  }
  assert.equal(row.method, "tools/call");
  assert.equal(
    row.name,
    key === "DOT"
      ? "lookup.version"
      : key === "PROMPT"
        ? "prompt-lookup"
        : "query-docs",
  );
  if (key === "PROMPT")
    assert.deepEqual(row.args, {
      name: "plan",
      arguments: { count: "3", flag: "true" },
    });
  else if (key === "STRING") assert.deepEqual(row.args, { query: "quoted" });
  else if (key !== "REOPEN")
    assert.deepEqual(row.args, { query: "native-" + key });
}
assert.deepEqual(
  journal.filter((j) => j.key === "REOPEN").map((j) => j.args.query),
  ["native-REOPEN", "native-RETURN"],
);
writeFileSync(
  join(home, "skillmcp.json"),
  JSON.stringify({ data, journal }, null, 2) + "\n",
);
console.log(
  "Verified 27 MCP skill routes, two native Oracle sessions and one cold resume",
);
