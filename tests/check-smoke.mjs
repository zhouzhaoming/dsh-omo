import fs from "node:fs";
import { join, basename, resolve, relative } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";

const root = resolve(process.argv[2]),
  workspace = resolve(process.argv[3]);
if (
  !basename(root).startsWith("dsh-omo-qa-") ||
  !/^work-[a-f0-9]{8}$/.test(relative(root, workspace))
)
  throw Error("Expected a disposable DSH test directory");
const dir = join(root, "sessions");
const files = fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd");
const sessions = files
  .map((f) =>
    zstdDecompressSync(fs.readFileSync(join(dir, f)))
      .toString("utf8")
      .trim()
      .split("\n")
      .map(JSON.parse),
  )
  .filter((l) => l[0].cwd === workspace);
const events = (l, type) => l.filter((e) => e.type === type).map((e) => e.data);
const rows = sessions.filter((l) => !l[0].parentSession);
const children = sessions.filter((l) => l[0].parentSession);
const extraOnly = process.argv.includes("--extra");
assert.equal(rows.length, extraOnly ? 24 : 48);
assert.equal(children.length, extraOnly ? 7 : 12);
const mcp = [
  "mcp__websearch__web_search_exa",
  "mcp__context7__resolve-library-id",
  "mcp__context7__query-docs",
  "mcp__grep_app__searchGitHub",
  "mcp__lsp__lsp_diagnostics",
];
const mcpSequence = ["read", ...mcp].join(",");
const expected = {
  PERMISSIONS: "!write,!pwsh,!web_fetch,!subagent,!glob,!grep,read",
  REMINDERS: "glob,glob,glob,glob",
  NO_REMINDERS: "glob,glob,glob,glob",
  PLAN_FORMAT: "write",
  MCP_JSON: "read,!mcp__context7__query-docs",
  GLOB: "glob",
  GREP: "grep",
  EDIT: "read,edit",
  EDIT_ERROR: "!edit",
  NOTEPAD_DENY: "!write",
  UNREAD_WRITE: "!write",
  READ_WRITE: "read,write",
  GOAL_CREATE: "create_goal,update_goal",
  GOAL_GET: "get_goal,update_goal",
  PLANNER_ALLOW: "write",
  PLANNER_DENY: "!write",
  DELEGATE: "subagent",
  ATLAS: "subagent",
  MODEL_CATEGORY: "subagent",
  INVALID: "!subagent",
  TODO: "todo_write",
  SKILL_DEBUGGING: "skill",
  LIMITED: "!subagent",
  ROLE_CATEGORY: "subagent",
  BUDGET: "subagent",
  ROTATE: "subagent,subagent",
  EMPTY: "subagent",
  PROJECT: "read,read",
  JOB_OUTPUT: "pwsh,job_list,job_output",
  JOB_CANCEL: "pwsh,job_list,job_kill,job_output",
  IMAGE: "subagent",
  MCP_GROUP: mcpSequence,
  MCP_NATIVE: mcpSequence,
  MCP_RESTRICTED: ["read", mcp[0], mcp[3]].join(","),
  MCP_CHILD: "subagent",
  MCP_ERR: "read,!mcp__context7__query-docs",
};
const sent = (l) =>
  events(l, "request/header").flatMap((h) => h.header.tools.map((t) => t.name));
const actionNames = (l) => events(l, "tool/call").map((t) => t.name);
const responses = (l) => events(l, "tool/result").map((t) => t.message);
const reportRoute = (l) =>
  events(l, "request/header").map((h) => h.header.config);
const results = {};
for (const l of rows) {
  const users = events(l, "user/message");
  const tag = JSON.stringify(users).match(/OMO_TEST_([A-Z_]+)/)?.[1];
  assert.ok(tag && !(tag in results));
  const calls = events(l, "tool/call");
  const answers = events(l, "tool/result").map((r) => r.message);
  const tools = calls
    .map((t) => {
      const result = answers.find((a) => a.toolCallId === t.callId);
      assert.ok(result);
      return (result.isError ? "!" : "") + t.name;
    })
    .join(",");
  assert.equal(
    tag.startsWith("MCP_") ? tools.replace(/^read,(?:read,)+/, "read,") : tools,
    expected[tag] ?? "",
    tag,
  );
  const headers = events(l, "request/header").map((h) => h.header.config);
  const ends = events(l, "turn/end").map((e) => e.reason.kind);
  assert.equal(ends.at(-1), "completed", tag);
  assert.ok(
    headers.length && headers.every((h) => h.provider === "omo-fixture"),
    tag,
  );
  const sys = events(l, "system/message")
    .flatMap((m) => m.message.content.map((c) => c.text))
    .join("\n");
  const body = answers
    .map((a) => a.content.map((c) => c.text).join(""))
    .join("\n");
  const notices = users
    .filter((m) => m.source?.kind === "dsh-omo")
    .flatMap((m) => m.content.map((c) => c.text))
    .join("\n");
  if (tag === "PERMISSIONS") {
    assert.equal(body.match(/OMO permission denied:/g)?.length, 5);
    assert.match(body, /rejected tool "grep"/);
  }
  if (tag === "PERMISSION_MENTION")
    assert.match(notices, /角色限制了子智能体委派/);
  if (["REMINDERS", "NO_REMINDERS"].includes(tag)) {
    assert.equal(
      notices.match(/\[Agent Usage Reminder\]/g)?.length ?? 0,
      tag === "REMINDERS" ? 3 : 0,
    );
    assert.equal(
      notices.match(/\[Category\+Skill Reminder\]/g)?.length ?? 0,
      tag === "REMINDERS" ? 1 : 0,
    );
  }
  if (tag === "PLAN_FORMAT") {
    assert.match(notices, /Effort band Medium/);
    assert.match(notices, /DSH normalized the duration/);
    assert.match(
      fs.readFileSync(join(workspace, ".omo/plans/format.md"), "utf8"),
      /\*\*Effort:\*\* Medium\r?\n/,
    );
    assert.match(notices, /malformed labels/);
  }
  if (tag === "MCP_JSON")
    assert.match(body, /JSON PARSE ERROR - IMMEDIATE ACTION REQUIRED/);
  if (tag === "INVALID")
    assert.match(body, /CALL FAILED - IMMEDIATE RETRY REQUIRED/);
  assert.equal(
    sys.includes("DSH integration:"),
    ![
      "HEPHAESTUS_BLOCKED",
      "AUTO_OFF",
      "SISYPHUS_DISABLED",
      "DENIED_PROVIDER",
      "MCP_NATIVE",
    ].includes(tag),
    tag,
  );
  if (
    [
      "AUTO_OFF",
      "EXPANSION_FILTER",
      "DISABLED_HOOK",
      "DISABLED_KEYWORD",
    ].includes(tag)
  )
    assert.ok(!sys.includes("ULTRAWORK MODE ENABLED"), tag);
  if (tag === "MODEL_CHAIN") assert.equal(headers[0].reasoningEffort, "high");
  if (tag === "EDIT_ERROR")
    assert.match(body, /EDIT ERROR - IMMEDIATE ACTION REQUIRED/);
  if (tag === "UNREAD_WRITE") assert.match(body, /before reading/);
  if (tag === "NOTEPAD_DENY") assert.match(body, /append-only/);
  if (tag === "SKILL_DEBUGGING") assert.match(body, /OMO_NATIVE_SKILL/);
  if (tag === "FALLBACK") {
    assert.deepEqual(ends, ["error", "completed"]);
    assert.equal(headers[0].model, "omo-think");
    assert.equal(headers.at(-1).model, "omo-fixture");
  }
  if (tag === "TODO")
    assert.equal(
      users.filter(
        (m) =>
          m.source?.kind === "dsh-omo" && m.source.summary?.includes("待办"),
      ).length,
      3,
    );
  if (tag.startsWith("PLANNER")) assert.match(sys, /OMO_PLAN_APPEND/);
  if (tag.startsWith("GOAL_"))
    assert.equal(events(l, "goal/change").at(-1).goal.phase, "complete");
  if (tag === "GOAL_GET") assert.match(sys, /ULTRAWORK MODE ENABLED/);
  const owned = children.filter((c) => c[0].parentSession === l[0].id);
  if (tag === "HEPHAESTUS_OVERRIDE") {
    assert.match(sys, /Hephaestus/);
    assert.equal(headers[0].reasoningEffort, "high");
  }
  if (tag === "LIMITED") assert.match(body, /提供商/);
  if (tag === "FALLBACK_OPTIONS") {
    assert.deepEqual(ends, ["error", "completed"]);
    assert.deepEqual(
      headers.map((h) => [
        h.model,
        h.reasoningEffort,
        h.temperature,
        h.maxTokens,
      ]),
      [
        ["omo-think", "low", 0.13, 2801],
        ["gpt-5.5-omo-test", "medium", 0.39, 2321],
      ],
    );
  }
  if (tag === "PROJECT") {
    for (const marker of ["OMO_PROJECT_AGENTS", "OMO_PROJECT_README"])
      assert.equal(JSON.stringify(users).split(marker).length, 2, marker);
  }
  if (tag === "JOB_OUTPUT") {
    assert.match(answers.at(-1).content[0].text, /OMO_JOB_RESULT/);
    assert.notEqual(events(l, "job/settled").at(-1).cause, "teardown");
  }
  if (tag === "JOB_CANCEL") {
    assert.match(body, /requested cancellation/);
    assert.equal(events(l, "job/settled").at(-1).status, "killed");
    assert.notEqual(events(l, "job/settled").at(-1).cause, "teardown");
  }
  if (tag.startsWith("MCP_")) {
    if (tag === "MCP_ERR") assert.match(body, /OMO_MCP_ERROR context7/);
    if (tag === "MCP_RESTRICTED") {
      assert.ok(!sent(l).some((t) => /^mcp__(context7|lsp)__/.test(t)));
      assert.equal(body.match(/OMO_MCP_OK/g)?.length, 2);
    }
    if (tag === "MCP_GROUP" || tag === "MCP_NATIVE")
      assert.equal(body.match(/OMO_MCP_OK/g)?.length, 5);
  }
  if (
    [
      "ROLE_CATEGORY",
      "BUDGET",
      "ROTATE",
      "IMAGE",
      "MCP_CHILD",
      "EMPTY",
    ].includes(tag)
  ) {
    assert.equal(owned.length, tag === "ROTATE" ? 2 : 1);
    for (const child of owned) {
      assert.ok(body.includes(child[0].id));
      assert.equal(events(child, "turn/end").at(-1).reason.kind, "completed");
    }
    const child = owned[0];
    if (tag === "EMPTY") assert.match(body, /Task Empty Response Warning/);
    if (tag === "ROTATE")
      assert.deepEqual(
        owned
          .sort((a, b) => a[0].createdAt - b[0].createdAt)
          .map((child) => reportRoute(child)[0].reasoningEffort),
        ["low", "high"],
      );
    if (tag === "MCP_CHILD") {
      assert.deepEqual(
        actionNames(child).filter((name) => name !== "read"),
        mcp,
      );
      assert.equal(
        JSON.stringify(responses(child)).match(/OMO_MCP_OK/g)?.length,
        5,
      );
      assert.ok(
        !sent(child).some((t) =>
          [
            "mcp__lsp__lsp_rename",
            "pwsh",
            "write",
            "edit",
            "subagent",
          ].includes(t),
        ),
      );
    }
    if (tag === "IMAGE") {
      assert.deepEqual(actionNames(child), ["read_image"]);
      assert.ok(responses(child)[0].content.some((c) => c.type === "image"));
    }
    if (tag === "BUDGET" || tag === "ROLE_CATEGORY") {
      const request = reportRoute(child)[0];
      assert.deepEqual(
        [request.reasoningEffort, request.temperature, request.maxTokens],
        ["low", 0.27, 1777],
      );
      const prompt = JSON.stringify(events(child, "system/message"));
      assert.equal(prompt.match(/OMO_LIMITED_TEXT/g)?.length, 1);
      assert.match(prompt, /\[TRUNCATED\]/);
      assert.doesNotMatch(prompt, /OMO_END_OF_CONTEXT/);
      if (tag === "ROLE_CATEGORY") assert.ok(!sent(child).includes("write"));
    }
  } else if (["DELEGATE", "ATLAS", "MODEL_CATEGORY"].includes(tag)) {
    assert.equal(owned.length, 1);
    assert.ok(body.includes(owned[0][0].id));
    assert.match(body, /to continue: subagent/);
    assert.equal(events(owned[0], "turn/end").at(-1).reason.kind, "completed");
    assert.equal(
      events(owned[0], "request/header")[0].header.config.reasoningEffort,
      tag === "DELEGATE" ? "high" : "low",
    );
    if (tag === "ATLAS")
      assert.ok(
        events(owned[0], "user/message").some((m) =>
          JSON.stringify(m.content).includes("NOTEPAD PATH: .omo/notepads/"),
        ),
      );
  } else if (tag === "GOAL_GET") {
    assert.equal(owned.length, 2);
    assert.deepEqual(
      owned
        .map(
          (c) =>
            JSON.stringify(events(c, "user/message")).match(
              /ULW read-only assignment: (explore|oracle)/,
            )?.[1],
        )
        .sort(),
      ["explore", "oracle"],
    );
  } else assert.equal(owned.length, 0);
  results[tag] = {
    session: l[0].id,
    tools,
    turns: ends,
    children: owned.map((o) => o[0].id),
    reminders: {
      usage: notices.match(/\[Agent Usage Reminder\]/g)?.length ?? 0,
      category: notices.match(/\[Category\+Skill Reminder\]/g)?.length ?? 0,
      plan: notices.match(/<plan-format-warning>/g)?.length ?? 0,
      normalized: notices.includes("DSH normalized the duration"),
      json: body.includes("JSON PARSE ERROR"),
      retry: body.includes("IMMEDIATE RETRY REQUIRED"),
      empty: body.includes("Task Empty Response Warning"),
    },
    requests: reportRoute(l),
    childRequests: owned.map((child) => ({
      id: child[0].id,
      routes: reportRoute(child),
      tools: actionNames(child),
    })),
  };
}
const evidence = {
  host: "0.3.0-rc.4",
  profile: "headless",
  source: "native DSH sessions + local model fixture",
  count: rows.length,
  childCount: children.length,
  results,
};
fs.writeFileSync(
  join(workspace, "test-result.json"),
  JSON.stringify(evidence, null, 2) + "\n",
);
console.log(
  "Verified " +
    rows.length +
    " native DSH scenarios and " +
    children.length +
    " direct child sessions",
);
