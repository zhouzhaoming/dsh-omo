import { orphaned, type SessionPresence } from "./session-presence.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { defineDomain, domainTable } from "@deepseek-ai/dsh-storage-domain";
import { ToolCallId } from "@deepseek-ai/dsh-llm";
import {
  defineTool,
  type ToolRunContext,
  type ToolBatchInput,
  type ToolBatchResult,
} from "@deepseek-ai/dsh-tools";
import { buildTeamModeStatusContent } from "@dsh-omo/upstream";
import type { Settings } from "../config";
import { namedTeams, teamSpec } from "./team-spec";

const memberSchema = z.object({
  name: z.string(),
  sessionId: z.string(),
  address: z.string(),
  role: z.string(),
  category: z.string().optional(),
  outcome: z.string().optional(),
});
type Member = z.infer<typeof memberSchema>;
const requestSchema = z.object({
  memberId: z.string(),
  requesterName: z.string(),
  requestedAt: z.number(),
  approvedAt: z.number().optional(),
  rejectedAt: z.number().optional(),
  rejectedReason: z.string().optional(),
});
const runSchema = z.object({
  bounds: z.object({
    maxMembers: z.number(),
    maxParallelMembers: z.number(),
    maxMessagesPerRun: z.number(),
    maxWallClockMinutes: z.number(),
    maxMemberTurns: z.number(),
  }),
  teamRunId: z.string(),
  teamName: z.string(),
  leadSessionId: z.string(),
  lead: z.string(),
  createdAt: z.number(),
  owned: z.boolean(),
  scope: z.enum(["user", "project"]),
  members: z.array(memberSchema),
  shutdownRequests: z.array(requestSchema),
  state: z.enum(["creating", "active", "deleted"]),
  orphanedAt: z.number().optional(),
});
type Run = z.infer<typeof runSchema>;
export const teamDomain = defineDomain({
  name: "dsh_omo_team",
  version: 1,
  tables: { runs: domainTable<string, Run>(runSchema as z.ZodType<Run>) },
});
interface Runs {
  entries(): IterableIterator<[string, Run]>;
  get(key: string): Run | undefined;
  put(key: string, run: Run): Promise<void>;
  delete(key: string): Promise<void>;
}
interface Agent {
  id: string;
  ctx: { tools: { execute(input: ToolBatchInput): Promise<ToolBatchResult> } };
}
interface TeamService {
  isEnabled(agent: Agent): boolean;
  setEnabled(agent: Agent, on: boolean, signal?: AbortSignal): Promise<void>;
  listTasks(agent: Agent): { status: string }[];
}
interface Children {
  rootOf(agent: Agent): Agent;
  capacityOf(agent: Agent): { running: number; limit: number };
  listDescendants(
    root: string,
    signal?: AbortSignal,
  ): Promise<
    {
      kind: string;
      id: string;
      parentId: string;
      activity?: string;
      name?: string;
    }[]
  >;
}
export interface TeamSlot {
  owner: string;
  member: Member;
}
const text = { type: "string" as const },
  required = { ...text, required: true as const };
const teamRunId = required,
  memberName = required;
const output = {
  schema: text,
  render: (_args: unknown, value: string) => [
    { type: "text" as const, text: value },
  ],
};
const latest = (run: Run, name: string) =>
  run.shutdownRequests.findLast((r) => r.memberId === name);
const pending = (r: Run["shutdownRequests"][number]) =>
  !r.approvedAt && !r.rejectedAt;
const state = (run: Run) =>
  run.state === "active" && run.shutdownRequests.some(pending)
    ? "shutdown_requested"
    : run.state;
const summary = (run: Run) => ({
  teamRunId: run.teamRunId,
  teamName: run.teamName,
  status: state(run),
  leadSessionId: run.leadSessionId,
  createdAt: run.createdAt,
  members: run.members,
  shutdownRequests: run.shutdownRequests,
  bounds: run.bounds,
});
const json = JSON.stringify;
const fields = {
  name: text,
  kind: { ...text, enum: ["category", "subagent_type"] },
  category: text,
  subagent_type: text,
  prompt: text,
  systemPrompt: text,
  description: text,
  role: text,
  loadSkills: { type: "array", items: text },
  isLead: { type: "boolean" },
} as const;
const inlineMember = {
  type: "object",
  additionalProperties: false,
  properties: fields,
} as const;
const inlineSpec = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: required,
    description: text,
    leadAgentId: text,
    lead: inlineMember,
    members: { type: "array", required: true, items: inlineMember },
  },
} as const;

// A run extends an existing DSH root. Children, tasks, inboxes and model
// requests stay native. The domain stores only membership and OMO decisions.
export function createTeams(
  runs: Runs,
  children: Children,
  settings: () => Settings,
  stop: (id: string, parent: Agent) => void,
  warn: (message: string) => void,
  pendingMail: (id: string) => readonly unknown[] = () => [],
) {
  const queues = new Map<string, Promise<unknown>>();
  const slots = new Map<string, TeamSlot>();
  function serialize<T>(id: string, task: () => Promise<T>) {
    const prior = queues.get(id) ?? Promise.resolve();
    const current = prior.catch(() => {}).then(task);
    queues.set(id, current);
    const clear = () => {
      if (queues.get(id) === current) queues.delete(id);
    };
    void current.then(clear, clear);
    return current;
  }
  function end(event: {
    id: string;
    parentSessionId: string;
    stopReason: string;
  }) {
    const root = event.parentSessionId;
    if (!root || !runs.get(root)?.members.some((m) => m.sessionId === event.id))
      return;
    void serialize(root, async () => {
      const run = runs.get(root);
      if (!run || run.state === "deleted") return;
      const member = run.members.find((m) => m.sessionId === event.id);
      if (
        !member ||
        settings().disabledHooks?.includes(
          event.stopReason === "completed"
            ? "team-member-status-handler"
            : "team-member-error-handler",
        )
      )
        return;
      await runs.put(root, {
        ...run,
        members: run.members.map((m) =>
          m === member ? { ...m, outcome: event.stopReason } : m,
        ),
      });
    }).catch((e) => warn(String(e)));
  }
  async function spawn(
    agent: Agent,
    m: Member,
    prompt: string,
    skills: string[],
    exec: ToolRunContext,
  ) {
    const id = ToolCallId("omo-team-" + randomUUID());
    slots.set(id, { owner: agent.id, member: m });
    try {
      const result = await agent.ctx.tools.execute({
        agent: exec.agent,
        signal: exec.signal,
        toolStep: exec.toolStep,
        calls: [
          {
            id,
            type: "tool-call",
            name: "subagent",
            arguments: json({
              ...(m.category
                ? { category: m.category }
                : { subagent_type: m.role }),
              prompt,
              description: m.name,
              load_skills: skills,
              run_in_background: true,
            }),
          },
        ],
      });
      for (const extra of result.additionalContexts) exec.deferContext(extra);
      const nested = result.results[0]?.result;
      if (!nested || nested.isError)
        throw Error(
          "Native team member delegation failed: " +
            (nested?.error.message ?? "unavailable"),
        );
      if (
        (nested.value as { session_id?: string } | null)?.session_id !==
        m.sessionId
      )
        throw Error("Native team member identity mismatch.");
    } finally {
      slots.delete(id);
    }
  }
  const slot = (owner: string, id: string) => {
    const value = slots.get(id);
    if (value?.owner !== owner) return;
    slots.delete(id);
    return value;
  };
  const active = (id: string) => {
    const run = runs.get(id);
    return run?.state !== "deleted" ? run : undefined;
  };
  async function release(root: Agent, teams: TeamService) {
    await serialize(root.id, async () => {
      const run = active(root.id);
      if (!run || children.rootOf(root) !== root) return;
      if (run.owned && teams.isEnabled(root))
        await teams.setEnabled(root, false);
      await runs.put(root.id, { ...run, state: "deleted", owned: false });
    });
  }
  async function recoverLeads(
    host: SessionPresence,
    enabled: () => boolean,
    only?: string,
  ) {
    if (!enabled()) return;
    const candidates = only ? [only] : Array.from(runs.entries(), ([id]) => id);
    for (const root of candidates) {
      const run = active(root);
      if (!run || run.leadSessionId !== root || host.live(root)) continue;
      try {
        await serialize(root, async () => {
          const current = active(root);
          if (
            !enabled() ||
            current?.teamRunId !== run.teamRunId ||
            current.leadSessionId !== root
          )
            return;
          if (!(await orphaned(host, current))) return;
          if (
            !enabled() ||
            active(root)?.teamRunId !== current.teamRunId ||
            current.members.some((m) => host.live(m.sessionId))
          )
            return;
          // Mirror a normal team_delete tombstone. A missing lead carries no
          // authority to stop or erase a native session, task or transcript.
          await runs.put(root, {
            ...current,
            state: "deleted",
            owned: false,
            orphanedAt: Date.now(),
          });
        });
      } catch (error) {
        warn("Team lead observation failed: " + String(error));
      }
    }
  }
  function bind(
    agent: Agent,
    teams: TeamService,
    role: string,
    parent?: string,
  ) {
    const rootId = parent ?? agent.id;
    const lead = !parent;
    function enabled() {
      const run = active(rootId);
      if (!lead && !run?.members.some((m) => m.sessionId === agent.id))
        return false;
      // DSH publishes the child runtime owner after agent/created. During
      // registration use the reserved membership only. Every execution still
      // verifies live ancestry with rootOf().
      return !!(run || settings().teamMode?.enabled || teams.isEnabled(agent));
    }
    function guard() {
      if (!enabled() || children.rootOf(agent).id !== rootId)
        throw Error("OMO team mode unavailable.");
    }
    function current(teamRunId: string) {
      guard();
      const run = active(rootId);
      if (
        !run ||
        run.teamRunId !== teamRunId ||
        run.leadSessionId !== rootId ||
        !run.members.some((m) => m.sessionId === agent.id)
      )
        throw Error("Unknown team run in this session.");
      return run;
    }
    function locked(exec: ToolRunContext, fn: () => Promise<unknown>) {
      return serialize(rootId, async () => {
        exec.signal.throwIfAborted();
        guard();
        return json(await fn());
      });
    }
    async function create(
      args: {
        teamName?: string;
        inline_spec?: unknown;
        leadSessionId?: string;
      },
      exec: ToolRunContext,
    ) {
      if (!lead || (args.leadSessionId && args.leadSessionId !== rootId))
        throw Error("team_create requires the current DSH lead.");
      const named = args.teamName?.trim();
      if (Boolean(named) === Boolean(args.inline_spec))
        throw Error("Specify exactly one of teamName or inline_spec.");
      const s = settings();
      const entry = namedTeams(s).find((item) => item.spec.name === named);
      if (named && !entry) throw Error("Unknown DSH team: " + named);
      const plan = teamSpec(named ? entry!.spec : args.inline_spec, role, s);
      const existing = active(rootId);
      if (existing) {
        if (existing.teamName === plan.name && existing.state === "active")
          return {
            teamRunId: existing.teamRunId,
            runtimeState: summary(existing),
          };
        throw Error(
          "Session already belongs to a team. Close it before creating another.",
        );
      }
      const capacity = children.capacityOf(agent);
      if (capacity.running + plan.members.length - 1 > capacity.limit)
        throw Error("Native DSH subagent capacity exceeded.");
      const addresses = new Set(
        (await children.listDescendants(rootId, exec.signal))
          .filter((row) => row.parentId === rootId)
          .map((row) => row.name),
      );
      const members = plan.members.map((m) => {
        const sessionId = m.lead ? rootId : randomUUID();
        const base = /^[a-z]/.test(m.name) ? m.name : "m-" + m.name;
        let address = base.slice(0, 32);
        if (address === "lead" || addresses.has(address))
          address = base.slice(0, 24) + "-" + sessionId.slice(0, 7);
        addresses.add(address);
        return {
          sessionId,
          name: m.name,
          address: m.lead ? "lead" : address,
          role: m.role,
          category: m.category,
        };
      });
      const run: Run = {
        teamRunId: randomUUID(),
        leadSessionId: rootId,
        lead: plan.lead,
        createdAt: Date.now(),
        owned: !teams.isEnabled(agent),
        scope: entry?.scope ?? "project",
        teamName: plan.name,
        state: "creating",
        bounds: {
          maxMembers: s.teamMode?.maxMembers ?? 8,
          maxParallelMembers: capacity.limit,
          maxMessagesPerRun: s.teamMode?.maxMessagesPerRun ?? 10000,
          maxWallClockMinutes: s.teamMode?.maxWallClockMinutes ?? 120,
          maxMemberTurns: s.teamMode?.maxMemberTurns ?? 500,
        },
        members,
        shutdownRequests: [],
      };
      await runs.put(rootId, run);
      try {
        if (run.owned) await teams.setEnabled(agent, true, exec.signal);
        for (const [i, item] of plan.members.entries()) {
          if (
            Date.now() >
            run.createdAt + run.bounds.maxWallClockMinutes * 60000
          )
            throw Error("Team creation exceeded maxWallClockMinutes.");
          if (item.lead) continue;
          exec.signal.throwIfAborted();
          await spawn(
            agent,
            members[i],
            [
              "Team: " + run.teamName,
              "TeamRunId: " + run.teamRunId,
              "Member: " + item.name,
              item.prompt,
            ].join("\n"),
            item.loadSkills,
            exec,
          );
        }
        exec.signal.throwIfAborted();
        const started: Run = { ...run, state: "active" };
        await runs.put(rootId, started);
        return { teamRunId: started.teamRunId, runtimeState: summary(started) };
      } catch (error) {
        try {
          for (const m of members)
            if (m.sessionId !== rootId) stop(m.sessionId, agent);
          if (run.owned && teams.isEnabled(agent))
            await teams.setEnabled(agent, false);
        } finally {
          await runs.delete(rootId);
        }
        throw error;
      }
    }
    function list(scope: string) {
      guard();
      const run = active(rootId),
        s = settings();
      const entries = new Map<
        string,
        {
          name: string;
          scope: string;
          status: string;
          memberCount: number;
          teamRunId?: string;
        }
      >();
      for (const d of namedTeams(s)) {
        if (scope !== "all" && scope !== d.scope) continue;
        const spec = teamSpec(d.spec, role, s);
        entries.set(spec.name, {
          name: spec.name,
          scope: d.scope,
          status: "not-started",
          memberCount: spec.members.length,
        });
      }
      if (run && (scope === "all" || scope === run.scope))
        entries.set(run.teamName, {
          name: run.teamName,
          scope: run.scope,
          status: state(run),
          teamRunId: run.teamRunId,
          memberCount: run.members.length,
        });
      return [...entries.values()];
    }
    async function status(run: Run, signal: AbortSignal) {
      const rows = await children.listDescendants(rootId, signal);
      const tasks: Record<string, number> = {
        total: 0,
        pending: 0,
        in_progress: 0,
        completed: 0,
        deleted: 0,
      };
      if (teams.isEnabled(agent))
        for (const task of teams.listTasks(agent)) {
          tasks[task.status] = (tasks[task.status] ?? 0) + 1;
          tasks.total++;
        }
      return {
        ...summary(run),
        tasks,
        concurrency: children.capacityOf(agent),
        members: run.members.map((m) => {
          const row = rows.find(
            (r) =>
              r.kind === "child" &&
              r.id === m.sessionId &&
              r.parentId === rootId,
          );
          const activity =
            m.sessionId === rootId
              ? "running"
              : (row?.activity ?? "unavailable");
          const status = latest(run, m.name)?.approvedAt
            ? "shutdown_approved"
            : activity === "running"
              ? "running"
              : m.outcome === "completed"
                ? "completed"
                : m.outcome
                  ? "errored"
                  : activity === "inactive"
                    ? "idle"
                    : "unavailable";
          return {
            ...m,
            status,
            activity,
            unreadMessages: pendingMail(m.sessionId).length,
          };
        }),
      };
    }
    async function remove(id: string, force: boolean, exec: ToolRunContext) {
      if (!lead) throw Error("team_delete is lead-only.");
      const run = current(id);
      const view = await status(run, exec.signal);
      for (const m of view.members) {
        if (m.sessionId === rootId) continue;
        if (force) {
          if (m.activity === "running") stop(m.sessionId, agent);
        } else if (
          m.activity === "running" ||
          !["shutdown_approved", "completed", "errored"].includes(m.status) ||
          (latest(run, m.name) && !latest(run, m.name)?.approvedAt)
        )
          throw Error("members still active");
      }
      if (run.owned && teams.isEnabled(agent))
        await teams.setEnabled(agent, false, exec.signal);
      await runs.put(rootId, { ...run, state: "deleted", owned: false });
      return { teamRunId: id, teamName: run.teamName, deleted: true };
    }
    async function decision(
      id: string,
      name: string,
      kind: "request" | "approve" | "reject",
      exec: ToolRunContext,
      reason?: string,
    ) {
      const run = current(id);
      const m = run.members.find(
        (m) => m.name === name && m.sessionId !== rootId,
      );
      if (!m) throw Error("Unknown or non-worker team member.");
      if (!lead && (kind === "request" || agent.id !== m.sessionId))
        throw Error(
          "Only the lead or the targeted member can answer this request.",
        );
      const prev = latest(run, name);
      const info = { teamRunId: id, memberName: name, requesterName: run.lead };
      const send = async (to: string, notice: object) => {
        // Route through DSH approval and role guards for lifecycle mail too.
        const address = run.members.find((m) => m.sessionId === to)?.address;
        if (!address) throw Error("Unknown team address.");
        const result = await agent.ctx.tools.execute({
          agent: exec.agent,
          signal: exec.signal,
          toolStep: exec.toolStep,
          calls: [
            {
              type: "tool-call",
              id: ToolCallId("omo-notice-" + randomUUID()),
              name: "send_message",
              arguments: json({ agent: address, message: json(notice) }),
            },
          ],
        });
        for (const extra of result.additionalContexts) exec.deferContext(extra);
        const nested = result.results[0]?.result;
        if (!nested || nested.isError)
          throw Error(
            "DSH send_message failed: " +
              (nested?.error.message ?? "unavailable"),
          );
      };
      if (kind === "request") {
        const notice = {
          ...info,
          targetMemberName: name,
          status: "shutdown_requested",
        };
        if (prev && pending(prev)) return notice;
        if (prev?.approvedAt) throw Error("Shutdown already approved.");
        await send(m.sessionId, { ...notice, kind: "shutdown_request" });
        await runs.put(rootId, {
          ...run,
          shutdownRequests: [
            ...run.shutdownRequests,
            {
              memberId: name,
              requesterName: run.lead,
              requestedAt: Date.now(),
            },
          ],
        });
        return notice;
      }
      if (!prev) throw Error("shutdown request missing");
      if (kind === "reject" && !reason?.trim())
        throw Error("A reason is required.");
      const approve = kind === "approve";
      const notice = {
        ...info,
        status: approve ? "shutdown_approved" : "shutdown_rejected",
        ...(approve
          ? { approverName: lead ? run.lead : name }
          : { rejectedBy: lead ? run.lead : name }),
        reason,
      };
      if (!pending(prev)) {
        if (
          approve
            ? prev.approvedAt
            : prev.rejectedAt && prev.rejectedReason === reason
        )
          return notice;
        throw Error(
          "Shutdown decision already recorded. Request shutdown again after rejection.",
        );
      }
      const update = approve
        ? { approvedAt: Date.now() }
        : { rejectedAt: Date.now(), rejectedReason: reason };
      const shutdownRequests = run.shutdownRequests.map((r) =>
        r === prev ? { ...r, ...update } : r,
      );
      if (!lead) await send(rootId, { ...notice, kind: notice.status });
      await runs.put(rootId, { ...run, shutdownRequests });
      return notice;
    }
    const tools = [
      defineTool({
        name: "team_list",
        host: "independent",
        description: "List configured DSH teams and this session's active run.",
        parameters: { scope: { ...text, enum: ["project", "user", "all"] } },
        output,
        execute: async (a) => json(list(a.scope ?? "all")),
      }),
      defineTool({
        name: "team_status",
        host: "independent",
        description:
          "Inspect the current OMO team, its DSH sessions, shutdown requests and native task counts.",
        parameters: { teamRunId },
        output,
        execute: (a, e) =>
          locked(e, () => status(current(a.teamRunId), e.signal)),
      }),
      defineTool({
        name: "team_approve_shutdown",
        host: "independent",
        description: "Approve the targeted member's pending shutdown.",
        parameters: { teamRunId, memberName },
        output,
        execute: (a, e) =>
          locked(e, () => decision(a.teamRunId, a.memberName, "approve", e)),
      }),
      defineTool({
        name: "team_reject_shutdown",
        host: "independent",
        description: "Reject the targeted member's shutdown with a reason.",
        parameters: { teamRunId, memberName, reason: required },
        output,
        execute: (a, e) =>
          locked(e, () =>
            decision(a.teamRunId, a.memberName, "reject", e, a.reason),
          ),
      }),
    ];
    const leaderTools = [
      defineTool({
        name: "team_create",
        host: "independent",
        description:
          "Create or reuse an OMO team in this DSH root. Supply teamName or inline_spec. Choose one explicit category or eligible subagent_type per worker. The caller is the lead.",
        parameters: {
          teamName: text,
          inline_spec: { oneOf: [inlineSpec, text] },
          leadSessionId: text,
        },
        output,
        execute: (a, e) => locked(e, () => create(a, e)),
      }),
      defineTool({
        name: "team_shutdown_request",
        host: "independent",
        description: "Request shutdown via the member's DSH inbox.",
        parameters: { teamRunId, targetMemberName: required },
        output,
        execute: (a, e) =>
          locked(e, () =>
            decision(a.teamRunId, a.targetMemberName, "request", e),
          ),
      }),
      defineTool({
        name: "team_delete",
        host: "independent",
        description:
          "Close this run after all workers finish. Force cancels the remaining members of this run. DSH task and session history is preserved.",
        parameters: { teamRunId, force: { type: "boolean" } },
        output,
        execute: (a, e) =>
          locked(e, () => remove(a.teamRunId, a.force === true, e)),
      }),
    ];
    function prompt() {
      if (!enabled()) return "";
      const run = active(rootId);
      const header = lead
        ? buildTeamModeStatusContent().replace(
            "team_task_list({ teamRunId })",
            "team_task_list({})",
          )
        : "OMO team worker. Answer only your own shutdown requests. The lead controls the team lifecycle.";
      const member = run?.members.find((m) => m.sessionId === agent.id);
      return [
        header,
        "Use DSH team_task_* directly for the shared task board. Use send_message with DSH addresses. Do not create another task board.",
        run && member
          ? "Current OMO team " +
            json({
              teamRunId: run.teamRunId,
              teamName: run.teamName,
              self: member.name,
              addresses: run.members.map((m) => [m.name, m.address]),
            })
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    }
    function checkMail(to: string, body: string) {
      const run = active(rootId);
      if (!run?.members.some((m) => m.sessionId === agent.id)) return;
      const recipient = run.members.find(
        (m) => m.address === to || m.sessionId === to,
      );
      if (!recipient) return;
      const policy = settings().teamMode;
      if (
        Buffer.byteLength(body, "utf8") >
        (policy?.messagePayloadMaxBytes ?? 32768)
      )
        return "OMO message payload limit exceeded.";
      const waiting = pendingMail(recipient.sessionId);
      const bytes = waiting.reduce<number>(
        (n, m) => n + Buffer.byteLength(json(m), "utf8"),
        0,
      );
      if (
        bytes + Buffer.byteLength(json({ message: body, agent: to }), "utf8") >
        (policy?.recipientUnreadMaxBytes ?? 262144)
      )
        return "OMO recipient unread limit exceeded.";
    }
    return {
      checkMail,
      tools: lead ? [...leaderTools, ...tools] : tools,
      enabled,
      prompt,
    };
  }
  return {
    bind,
    recoverLeads,
    end,
    slot,
    release,
    drain: () => Promise.allSettled(queues.values()),
  };
}
