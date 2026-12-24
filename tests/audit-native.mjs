// Inspect only synthetic sessions created in the dedicated DSH integration profile.
// No prompt bodies, model output, credentials or private workspace data are exported.
import fs from "node:fs";
import { join, basename, relative } from "node:path";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import { rolePrompt, categoryPrompt, builtinSkills } from "../dist/upstream.js";
import { ROLE_IDS, CATEGORY_IDS } from "../src/config.ts";

const dir = process.argv[2] ?? join(tmpdir(), "dsh-omo-qa-rc4");
if (!basename(dir).startsWith("dsh-omo-qa-"))
  throw Error("Only synthetic test homes are supported");
const sessionsDir = join(dir, "sessions");
const records = JSON.parse(
  fs.readFileSync(join(dir, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const files = fs
  .readdirSync(sessionsDir, { recursive: true })
  .filter((file) => basename(file) === "session.v4.jsonl.zstd");
const cases = [];
const denials = new Set();
const roles = new Set(),
  categories = new Set();
const templates = new Map(
  builtinSkills().map((s) => [s.name, s.template.trim()]),
);
const matched = new Set();
const completedTools = new Set();
function toolEvidence(logs) {
  return logs
    .filter((e) => e.type === "tool/call")
    .map(({ data: d }) => {
      const result = logs.find(
        (e) =>
          e.type === "tool/result" && e.data.message.toolCallId === d.callId,
      )?.data.message;
      const body = result?.content.map((c) => c.text ?? "").join("") ?? "";
      const row = {
        name: d.name,
        ok: !!result && !result.isError,
        characters: body.length,
      };
      if (row.ok) completedTools.add(row.name);
      let args = {};
      try {
        args = JSON.parse(d.arguments);
      } catch {}
      if (row.name === "skill" && templates.has(args.name)) {
        row.nativeFixture = body.includes("OMO_NATIVE_SKILL");
        row.skill = args.name;
        row.templateMatch = body.includes(templates.get(args.name));
        // Native large-output retention keeps the complete skill in a spill file.
        const full = body.match(
          /Full formatted result stored at: (.+?-skill\.txt)\. Use read/,
        )?.[1];
        if (
          full &&
          fs.existsSync(full) &&
          /^dsh-spill-[\w-]+[\\/]session-[a-f0-9-]+[\\/][a-f0-9]+-skill\.txt$/i.test(
            relative(tmpdir(), fs.realpathSync(full)),
          )
        ) {
          const retained = fs.readFileSync(full, "utf8");
          row.retainedCharacters = retained.length;
          row.templateMatch = retained.includes(templates.get(args.name));
        }
        if (row.ok && row.templateMatch) matched.add(args.name);
      }
      if (row.name === "subagent") {
        row.route =
          args.category ??
          args.subagent_type ??
          (args.session_id ? "resume" : "missing");
        row.background = !!args.run_in_background;
        row.child = body.match(/session_id: ([a-f0-9-]{36})/)?.[1];
        row.resumed = args.session_id
          ? row.child === args.session_id
          : undefined;
        row.returned = body.includes("OMO_SMOKE");
        row.resumeHint = body.includes("to continue: subagent(session_id=");
      }
      if (row.name === "edit" && !row.ok)
        row.recovery = body.includes("EDIT ERROR - IMMEDIATE ACTION REQUIRED");
      if (row.ok && row.name === "background_output") {
        const output = JSON.parse(body);
        row.child = output.task_id;
        row.outcome = output.status;
        row.blocking = !!args.block;
      }
      if (row.ok && row.name === "background_cancel")
        row.interrupted = JSON.parse(body).requested;
      if (!row.ok && body.includes("未找到属于当前会话的 OMO 子任务"))
        denials.add("未找到属于当前会话的 OMO 子任务");
      if (
        !row.ok &&
        /subagent (depth|limit)|Unknown, disabled or non-auxiliary role|Specify exactly one enabled|Prometheus 仅可进行规划/.test(
          body,
        )
      )
        denials.add(body.slice(0, 145));
      return row;
    });
}
for (const file of files) {
  const logs = zstdDecompressSync(fs.readFileSync(join(sessionsDir, file)))
    .toString("utf8")
    .trim()
    .split("\n")
    .map(JSON.parse);
  const header = logs[0],
    record = records[header.id];
  const events = logs.filter((e) => e.type === "user/message");
  const tags = Array.from(
    new Set(
      events.flatMap(
        (e) =>
          JSON.stringify(e.data.content).match(/OMO_TEST_[A-Z0-9_]+/g) ?? [],
      ),
    ),
  );
  const commands = logs.filter((e) => e.type === "command/done");
  const commandResults = logs
    .filter((e) => e.type === "command/run")
    .map((e) => ({
      name: e.data.name,
      kind: commands.find((c) => c.data.commandId === e.data.commandId)?.data
        .kind,
      argsForwarded:
        !!e.data.args?.trim() &&
        events.some((m) =>
          m.data.content.some(
            (part) =>
              part.type === "text" && part.text.includes(e.data.args.trim()),
          ),
        ),
    }));
  for (const c of commands) {
    if (
      c.data.kind === "error" &&
      /subagent (depth|limit)|Unknown or disabled category|Unknown, disabled or non-auxiliary role/.test(
        c.data.text,
      )
    )
      denials.add(c.data.text.slice(0, 140));
  }
  if (!tags.length) continue;
  const prompts = logs
    .filter((e) => e.type === "system/message")
    .flatMap((e) => {
      const message = e.data.message;
      const section = message.source.sections?.find(
        (s) => s.name === "dsh-omo-role",
      );
      if (!section) return [];
      return [
        {
          state: section.state,
          text: message.content[section.contentIndex]?.text ?? "",
        },
      ];
    });
  const requests = logs
    .filter((e) => e.type === "request/header")
    .map((e) => e.data.header);
  const last = logs.filter((e) => e.type === "turn/end").at(-1)?.data
    ?.reason?.kind;
  const c = requests[0]?.config;
  if (!c) continue;
  const model = c.provider + "/" + c.model;
  const first = prompts[0]?.text ?? "";
  const tools = requests[0].tools?.map((t) => t.name) ?? [];
  const name = record?.role;
  const summary = {
    session: header.id,
    tags,
    depth: header.delegationDepth ?? 0,
    origin: header.origin ?? "root",
    parent: header.parentSession ?? null,
    roleAtLastSave: name,
    category: record?.category,
    attached: record?.parent === header.parentSession,
    selections: requests.map(({ config }) => [
      config.provider,
      config.model,
      config.reasoningEffort ?? null,
    ]),
    states: prompts.map((p) => ({
      active: p.state === "active",
      ulw: p.text.includes("ULTRAWORK MODE ENABLED"),
      hyperplan: p.text.includes("HYPERPLAN MODE ENABLED"),
      combined: p.text.includes("hyperplan-ultrawork-mode"),
      appended: [
        "OMO_SISYPHUS_APPENDED",
        "OMO_ORACLE_APPENDED",
        "OMO_DEEP_APPENDED",
        "OMO_PLAN_APPEND",
      ].filter((k) => p.text.includes(k)),
    })),
    actions: toolEvidence(logs),
    commands: commandResults,
    controls: requests.map((h) => ({
      maxTokens: h.config.maxTokens,
      canEdit: h.tools?.some((t) => t.name === "edit"),
      canGrep: h.tools?.some((t) => t.name === "grep"),
    })),
    goals: logs
      .filter((e) => e.type === "goal/change")
      .map((e) => [
        e.data.operation,
        e.data.goal.phase,
        e.data.goal.maxGoalRounds,
      ]),
    teamMode: logs
      .filter((e) => e.type === "team/mode")
      .map((e) => e.data.enabled),
    teamTasks: logs
      .filter((e) => e.type === "team/task")
      .map((e) => [e.data.task.id, e.data.task.revision, e.data.task.status]),
    continuationCount: events.filter(
      (e) =>
        e.data.source?.kind === "dsh-omo" &&
        e.data.source?.summary?.includes("待办"),
    ).length,
    recoveries: events.filter(
      (e) =>
        e.data.source?.kind === "dsh-omo" &&
        e.data.source?.summary?.includes("回退"),
    ).length,
    errors: logs
      .filter((e) => e.type === "turn/end" && e.data.reason?.kind === "error")
      .map((e) => e.data.reason.error.code),
    skillContext: events.some((e) =>
      JSON.stringify(e.data.content).includes("<skill name="),
    ),
    atlasDirective: events.some((e) =>
      JSON.stringify(e.data.content).includes("NOTEPAD PATH: .omo/notepads/"),
    ),
    delegate: tools.includes("subagent"),
    canWrite: tools.includes("write") || tools.includes("edit"),
    returned: events.some((e) => e.data.source?.kind === "subagent-settled"),
    outcome: last,
  };
  if (record?.parent) {
    const category = record.category;
    const expectedCategory =
      category && CATEGORY_IDS.includes(category)
        ? categoryPrompt(category, model)
        : undefined;
    const expected = rolePrompt(name, model, [], [], [], [], expectedCategory);
    summary.exactRolePrefix = !!expected && first.startsWith(expected.trim());
    summary.exactCategoryCount = expectedCategory
      ? first.split(expectedCategory).length - 1
      : undefined;
    summary.overrideMarkers = [
      "OMO_ROLE_EDIT",
      "OMO_CUSTOM_ROLE",
      "OMO_CUSTOM_ROLE_EDIT",
      "OMO_CATEGORY_EDIT",
      "OMO_CUSTOM_CATEGORY",
    ].filter((s) => first.includes(s));
    if (
      summary.attached &&
      last === "completed" &&
      summary.exactRolePrefix &&
      ROLE_IDS.includes(name)
    )
      roles.add(name);
    if (
      summary.attached &&
      last === "completed" &&
      summary.exactRolePrefix &&
      summary.exactCategoryCount === 1
    )
      categories.add(category);
  }
  cases.push(summary);
}
const data = {
  host: "0.3.0-rc.4",
  model: "deterministic native llm-pi-ai loopback",
  originalRolePrefixes: [...roles].sort(),
  originalCategories: [...categories].sort(),
  originalSkills: [...matched].sort(),
  completedTools: [...completedTools].sort(),
  admission: [...denials],
  cases,
};
fs.writeFileSync(
  "review/native-evidence.json",
  JSON.stringify(data, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    sessions: cases.length,
    roles: data.originalRolePrefixes,
    categories: data.originalCategories,
    admission: data.admission,
    skills: matched.size,
    tools: data.completedTools,
    continuations: cases.filter((c) => c.continuationCount).length,
    fallback: cases.filter((c) => c.recoveries).length,
  }),
);
