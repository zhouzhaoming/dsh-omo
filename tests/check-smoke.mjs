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
const remindersOnly = process.argv.includes("--reminders");
const goalsOnly = process.argv.includes("--goals");
const writingOnly = process.argv.includes("--writing");
assert.equal(
  rows.length,
  writingOnly ? 12 : goalsOnly ? 7 : remindersOnly ? 3 : extraOnly ? 24 : 49,
);
assert.equal(
  children.length,
  writingOnly ? 8 : goalsOnly ? 6 : remindersOnly ? 0 : extraOnly ? 8 : 12,
);
const mcp = [
  "mcp__websearch__web_search_exa",
  "mcp__context7__resolve-library-id",
  "mcp__context7__query-docs",
  "mcp__grep_app__searchGitHub",
  "mcp__lsp__lsp_diagnostics",
];
const mcpSequence = ["read", ...mcp].join(",");
const expected = {
  DELIVERY_FILTER: "subagent",
  DELIVERY_SCOPE: "subagent",
  DELIVERY_SOLO: "!subagent",
  DELIVERY_OFFLINE: "!subagent",
  DELIVERY_CHECK: "write",
  WRITER_REPORT: "subagent,subagent",
  PERMISSIONS: "!write,!pwsh,!web_fetch,!subagent,!glob,!grep,read",
  SIDEBAR: "skill,skill,read,read,read,read",
  REMINDERS: "glob,glob,glob,glob",
  NO_REMINDERS: "glob,glob,glob,glob",
  MCP_JSON: "read,!mcp__context7__query-docs",
  GLOB: "glob",
  GREP: "grep",
  EDIT: "read,edit",
  EDIT_ERROR: "!edit",
  NOTEPAD_DENY: "!write",
  UNREAD_WRITE: "!write",
  READ_WRITE: "read,write",
  GOAL_CREATE: "create_goal,get_goal,update_goal",
  GOAL_GET: "subagent,get_goal,update_goal",
  POLICY_ULW: "subagent",
  POLICY_DECLINE: "subagent,!create_goal",
  PLANNER_ALLOW: "!write",
  PLANNER_DENY: "!write",
  DELEGATE: "subagent",
  ATLAS: "!subagent",
  MODEL_CATEGORY: "subagent",
  INVALID: "!subagent",
  TODO: "todo_write",
  SKILL_DEBUGGING: "skill",
  LIMITED: "!subagent",
  ROLE_CATEGORY: "subagent",
  BUDGET: "subagent",
  ROTATE: "subagent,subagent",
  DUPLICATE: "subagent,!subagent",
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
  if (tag === "SIDEBAR") {
    assert.match(body, /<skill_content name="debugging">/);
    assert.match(body, /<skill_content name="review-work">/);
    const notes = l.filter(
      (e) =>
        e.type === "user/message" &&
        e.data.source?.summary === "OMO · 委派与技能提醒",
    );
    assert.equal(notes.length, 1);
    assert.equal(
      l.filter(
        (e) =>
          e.type === "tool/call" &&
          e.data.name === "read" &&
          e.seq < notes[0].seq,
      ).length,
      3,
    );
    const text = notes[0].data.content[0].text;
    assert.match(text, /Reuse skills already loaded/);
    assert.match(text, /Explore/);
    assert.doesNotMatch(
      text,
      /visual-engineering|debugging|review-work|Librarian|load_skills|subagent\(/,
    );
  }
  if (["REMINDERS", "NO_REMINDERS"].includes(tag)) {
    assert.equal(
      notices.match(/\[Agent Usage Reminder\]/g)?.length ?? 0,
      tag === "REMINDERS" ? 1 : 0,
    );
    assert.equal(
      notices.match(/\[Category\+Skill Reminder\]/g)?.length ?? 0,
      tag === "REMINDERS" ? 1 : 0,
    );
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
      "EXPANSION_EMPTY",
      "DISABLED_HOOK",
      "DISABLED_KEYWORD",
    ].includes(tag)
  )
    assert.doesNotMatch(sys + notices, /ULTRAWORK MODE ENABLED|ULW · This user turn only/, tag);
  if (tag === "MODEL_CHAIN") assert.equal(headers[0].reasoningEffort, "high");
  if (tag === "EDIT_ERROR")
    assert.match(body, /EDIT ERROR - IMMEDIATE ACTION REQUIRED/);
  if (tag === "UNREAD_WRITE") assert.match(body, /before reading/);
  if (tag === "NOTEPAD_DENY") assert.match(body, /before reading/);
  if (tag === "ATLAS")
    assert.match(body, /Atlas 需要本会话中已批准的 DSH 计划/);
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
  if (tag.startsWith("GOAL_")) {
    const changes = events(l, "goal/change");
    assert.equal(changes.filter((c) => c.operation === "create").length, 1);
    assert.equal(changes.at(-1).goal.phase, "complete");
  } else if (goalsOnly) assert.equal(events(l, "goal/change").length, 0);
  if (goalsOnly) {
    if (["POLICY_SIMPLE", "GOAL_CREATE"].includes(tag)) {
      assert.match(sys, /answer questions, explain code/);
      assert.match(sys, /complex refactoring or sustained debugging/);
      assert.ok(sent(l).includes("create_goal"));
    } else if (tag === "POLICY_ULW") {
      assert.match(sys, /OMO manual goals only/);
      assert.doesNotMatch(sys, /OMO Goal policy/);
      assert.ok(!sent(l).includes("create_goal"));
      for (const name of ["get_goal", "update_goal"])
        assert.ok(sent(l).includes(name));
    } else if (tag === "POLICY_DECLINE") {
      assert.match(sys, /The user declined a new goal/);
      assert.match(body, /用户明确要求本次不创建 Goal/);
    } else assert.doesNotMatch(sys, /OMO Goal policy/);
    if (tag === "POLICY_DISABLED") assert.ok(!sent(l).includes("create_goal"));
    if (tag === "AUTO_OFF") {
      assert.doesNotMatch(sys, /OMO manual goals only/);
      assert.ok(sent(l).includes("create_goal"));
    }
    if (tag === "GOAL_GET")
      assert.match(sys, /DSH Goal · Use the existing goal/);
  }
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
      "DUPLICATE",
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
    if (tag === "DUPLICATE")
      assert.ok(answers[1].content[0].text.includes("session_id=" + child[0].id));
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
      // Research roles can load skills and run guarded read-only commands.
      assert.ok(sent(child).includes("skill") && sent(child).includes("pwsh"));
      assert.ok(
        !sent(child).some((t) =>
          [
            "mcp__lsp__lsp_rename",
            "apply_patch",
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
  } else if (tag === "DELIVERY_LOCAL") {
    assert.equal(owned.length, 1);
    assert.equal(reportRoute(owned[0])[0].model, "gpt-5.5-omo-test");
    assert.deepEqual(actionNames(owned[0]), ["write", "read"]);
    assert.match(notices, /Writing already handled.*Author read back/);
    assert.doesNotMatch(JSON.stringify(l), /QA_CHILD_ONLY/);
    assert.match(
      fs.readFileSync(join(workspace, "V2.md"), "utf8"),
      /QA_CHILD_ONLY/,
    );
  } else if (tag === "DELIVERY_EXISTING") {
    assert.equal(owned.length, 1);
    assert.deepEqual(actionNames(owned[0]), ["read", "write"]);
    assert.deepEqual(
      responses(owned[0]).map((x) => !!x.isError),
      [false, true],
    );
    assert.match(
      fs.readFileSync(join(workspace, "V2.md"), "utf8"),
      /QA_CHILD_ONLY/,
    );
    assert.match(notices, /No successful file-tool write/);
  } else if (tag === "DELIVERY_TINY") {
    assert.equal(owned.length, 0);
    assert.match(notices, /inputs are small/);
  } else if (tag === "DELIVERY_SCOPE") {
    assert.equal(owned.length, 1);
    assert.deepEqual(
      responses(owned[0]).map((x) => !!x.isError),
      [true, false],
    );
    assert.ok(!fs.existsSync(join(workspace, "forbidden.md")));
    assert.equal(
      fs.readFileSync(join(workspace, "permitted.md"), "utf8"),
      "OK",
    );
  } else if (tag === "DELIVERY_FILTER") {
    assert.equal(owned.length, 1);
    assert.match(notices, /narrow the corpus/);
    assert.equal(notices.match(/Reassess the remaining document/g)?.length, 1);
  } else if (tag === "DELIVERY_CHECK") {
    assert.equal(notices.match(/Check the current behavior and a regression case/g)?.length, 1);
    assert.match(notices, /Report exactly which checks ran or remain unverified/);
  } else if (tag === "DELIVERY_SOLO" || tag === "DELIVERY_OFFLINE") {
    assert.equal(owned.length, 0);
    assert.match(body, /独立完成|离线处理/);
  } else if (tag.startsWith("WRITER_")) {
    assert.doesNotMatch(notices, /ULW · This user turn only/);
    assert.doesNotMatch(JSON.stringify(l), /QA_DOCUMENT_BODY/);
    if (tag === "WRITER_DISABLED") {
      assert.equal(owned.length, 0);
      assert.match(notices, /请先启用 Writing 分类/);
      assert.doesNotMatch(sys, /Reassess the deliverable/);
    } else if (tag === "WRITER_CUSTOM") {
      assert.equal(owned.length, 1);
      assert.match(
        JSON.stringify(events(owned[0], "system/message")),
        /OMO_CUSTOM_AUTHOR/,
      );
      assert.equal(reportRoute(owned[0])[0].model, "omo-think");
    } else {
      const alias = tag === "WRITER_ALIAS";
      if (!alias) {
        assert.equal(
          notices.match(/Native file operations observed/g)?.length,
          1,
        );
        assert.match(notices, /1 headings/);
      }
      assert.match(sys, /Reassess the deliverable/);
      assert.equal(owned.length, alias ? 1 : 2);
      const writer = owned.find((c) => actionNames(c).includes("write"));
      assert.ok(writer);
      assert.deepEqual(actionNames(writer), ["write"]);
      assert.equal(reportRoute(writer)[0].model, "gpt-5.5-omo-test");
      assert.equal(reportRoute(writer)[0].reasoningEffort, "medium");
      const prompt = JSON.stringify(events(writer, "system/message"));
      assert.match(prompt, /<Document_Delivery>/);
      if (alias) assert.match(prompt, /QA_WRITING gpt-5.5-omo-test writing/);
      else {
        const [first, second] = calls.map((c) => JSON.parse(c.arguments));
        assert.equal(first.subagent_type, "librarian");
        assert.equal(second.category, "writing");
        assert.match(second.prompt, /QA_VERIFIED_FACT/);
      }
      const file = alias ? "guide.md" : "report.md";
      assert.ok((alias ? notices : body).includes(file + " saved."));
      assert.match(
        fs.readFileSync(join(workspace, file), "utf8"),
        /QA_DOCUMENT_BODY[\s\S]+QA_VERIFIED_FACT/,
      );
    }
  } else if (["DELEGATE", "MODEL_CATEGORY"].includes(tag)) {
    assert.equal(owned.length, 1);
    assert.ok(body.includes(owned[0][0].id));
    assert.match(body, /to continue: subagent/);
    assert.equal(events(owned[0], "turn/end").at(-1).reason.kind, "completed");
    assert.equal(
      events(owned[0], "request/header")[0].header.config.reasoningEffort,
      tag === "DELEGATE" ? "high" : "low",
    );
  } else if (["GOAL_GET", "POLICY_ULW", "POLICY_DECLINE"].includes(tag)) {
    assert.equal(owned.length, 2);
    assert.match(notices, /ULW · This user turn only/);
    for (const child of owned) {
      assert.doesNotMatch(
        JSON.stringify(events(child, "system/message")),
        /OMO Goal policy/,
      );
      if (tag === "POLICY_ULW") assert.ok(!sent(child).includes("create_goal"));
      assert.equal(events(child, "turn/end").at(-1).reason.kind, "completed");
    }
    assert.deepEqual(
      owned
        .map(
          (c) =>
            JSON.stringify(events(c, "user/message")).match(
              /OMO_TEST_POLICY_(CODE|SCOPE)/,
            )?.[1],
        )
        .sort(),
      ["CODE", "SCOPE"],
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
  host: process.argv[5] ?? "unknown",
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
