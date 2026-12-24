import { randomUUID } from "node:crypto";
import { createUserMessage, ToolCallId } from "@deepseek-ai/dsh-llm";
import {
  defineTool,
  type ToolRunContext,
  type ToolBatchInput,
  type ToolBatchResult,
} from "@deepseek-ai/dsh-tools";
import {
  createMonitorStatusInjectorHook,
  MonitorRingBuffer,
} from "@dsh-omo/upstream";
import {
  MonitorStream,
  monitorOptions,
  compileFilter,
  allowedMonitorCommand,
  type JobRead,
} from "./monitor-stream";
import type { MonitorSettings } from "../config";

interface Job {
  id: string;
  owner?: string;
  status: "running" | "stopping" | "completed" | "killed" | "failed";
  kind: string;
  label: string;
  startedAt: number;
  exitCode?: number;
}
interface Jobs {
  get(id: string, owner: string): Job;
  readAt(id: string, offset: number, owner: string): JobRead;
  kill(id: string, owner: string, reason: string): string;
  wait(
    id: string,
    timeout: number,
    owner: string,
    signal: AbortSignal,
  ): Promise<Job>;
  events: {
    subscribe(
      filter: { owner: string },
      observe: (
        event:
          | { type: "output"; id: string }
          | {
              type:
                | "registered"
                | "settled"
                | "removed"
                | "progress"
                | "stopping";
              job: Job;
            },
      ) => void,
    ): () => void;
  };
}
interface Parent {
  id: string;
  status: string;
  ctx: { tools: { execute(input: ToolBatchInput): Promise<ToolBatchResult> } };
  inject(message: ReturnType<typeof createUserMessage>): void;
  steer(message: ReturnType<typeof createUserMessage>): void;
}
interface Start {
  command: string;
  label?: string;
  mode?: string;
  match_pattern?: string;
}
const output = {
  schema: { type: "string" as const },
  render: (_args: unknown, text: string) => [{ type: "text" as const, text }],
};
const monitor_id = { type: "string" as const, required: true as const };
const running = (job: Job) =>
  job.status === "running" || job.status === "stopping";
const empty = new MonitorRingBuffer({ ringMaxLines: 1 }).getCounters();

// One scope per primary DSH agent. Job ownership and dispatch are always
// resolved by the host. This map contains ONLY ids returned by our own calls.
export function bindMonitors(
  agent: Parent,
  jobs: Jobs,
  shell: string,
  settings: MonitorSettings,
  owners: Map<string, string>,
  warn: (reason: string) => void,
) {
  const opts = monitorOptions(settings);
  const owner = agent.id;
  const records = new Map<string, MonitorStream>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const lifetime = new AbortController();
  let starting = 0,
    closed = false;
  const pending = new Map<string, { text: string; terminal: boolean }[]>();
  const active = () =>
    [...records.values()].filter((item) => item.handle.status === "running");
  const statusHook = createMonitorStatusInjectorHook(
    {
      list: (id) =>
        id === owner
          ? active().map((item) => ({
              ...item.handle,
              counters: item.ring.getCounters(),
            }))
          : [],
    },
    { enabled: true },
  );
  let status = "";
  async function refreshStatus() {
    const messages: {
      info: { role: string };
      parts: { type: string; text?: string }[];
    }[] = [{ info: { role: "user" }, parts: [] }];
    await statusHook["experimental.chat.messages.transform"](
      { sessionID: owner },
      { messages },
    );
    if (!closed) status = messages[0].parts[0]?.text ?? "";
  }
  function deliver() {
    if (closed) return;
    for (const [id, queue] of pending) {
      const row = records.get(id);
      if (!row || row.handle.status === "stopped") {
        pending.delete(id);
        continue;
      }
      if (agent.status !== "idle" && row.handle.mode === "idle") continue;
      // Native inbox consumes live context on a step boundary. A terminal
      // envelope may wake an idle owner once, exactly like DSH job completion.
      while (queue.length) {
        const notice = queue[0];
        const message = createUserMessage({
          content: [{ type: "text", text: notice.text }],
          source: {
            kind: "dsh-omo",
            form: "notice",
            summary: "OMO · " + row.handle.label,
          } as any,
        });
        try {
          if (notice.terminal && agent.status === "idle") agent.steer(message);
          else agent.inject(message);
          queue.shift();
        } catch (error) {
          warn("monitor delivery: " + String(error));
          break;
        }
      }
      if (!queue.length) pending.delete(id);
    }
  }
  function queue(id: string, text: string, terminal: boolean) {
    if (closed) return;
    const list = pending.get(id) ?? [];
    // Slow owners must not accumulate unbounded output. Raw retained lines
    // and the sequence cursor remain available through monitor_output.
    if (list.length >= Math.ceil(opts.ringMaxLines / opts.batchMaxLines) + 1) {
      list.shift();
      text =
        "Earlier monitor batches omitted. Inspect monitor_output for retained lines.\n" +
        text;
    }
    list.push({ text, terminal });
    pending.set(id, list);
    queueMicrotask(deliver);
  }
  function release(id: string) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    const old = [...records.values()].filter(
      (row) => row.handle.status !== "running",
    );
    while (old.length > opts.maxMonitorsPerSession) {
      const first = old.shift()!.handle.id;
      records.delete(first);
      owners.delete(first);
      pending.delete(first);
    }
    void refreshStatus();
  }
  function stop(id: string, reason: string) {
    const row = records.get(id);
    if (!row || row.handle.status !== "running") return false;
    const outcome = jobs.kill(id, owner, reason);
    if (outcome === "already-finished") {
      pump(jobs.get(id, owner));
      return false;
    }
    pending.delete(id);
    row.finish("stopped");
    release(id);
    return true;
  }
  function pump(job: Job) {
    const row = records.get(job.id);
    if (closed || job.owner !== owner || row?.handle.status !== "running")
      return;
    try {
      row.read(jobs.readAt(job.id, row.offset, owner));
      if (running(job)) {
        void refreshStatus();
        return;
      }
      row.finish(
        job.status === "killed"
          ? "stopped"
          : job.status === "completed"
            ? "exited"
            : "failed",
        job.exitCode,
      );
      release(job.id);
    } catch (e) {
      warn("monitor stream: " + String(e));
      if (running(job))
        try {
          jobs.kill(job.id, owner, "monitor stream failed");
        } catch {
          warn("monitor cleanup failed");
        }
      row.dispose();
      row.handle.status = "failed";
      release(job.id);
    }
  }
  const unsubscribe = jobs.events.subscribe({ owner }, (event) => {
    if (closed) return;
    if (event.type === "output") {
      if (records.has(event.id)) pump(jobs.get(event.id, owner));
    } else if (event.type === "settled") pump(event.job);
  });
  async function start(args: Start, exec: ToolRunContext) {
    if (closed || exec.agent?.id !== owner || !settings.enabled)
      throw Error("monitor_start denied: inactive owner");
    if (
      args.mode !== undefined &&
      args.mode !== "idle" &&
      args.mode !== "live_safe"
    )
      throw Error("Unsupported monitor mode.");
    if (
      !allowedMonitorCommand(
        args.command,
        settings.allowedCommands ?? undefined,
      )
    )
      throw Error("monitor_start denied: command not in allowedCommands");
    const matches = compileFilter(args.match_pattern, opts);
    if (starting + active().length >= opts.maxMonitorsPerSession)
      throw Error("max_monitors_per_session reached");
    const mode =
      args.mode === "live_safe" && settings.liveModeEnabled
        ? "live_safe"
        : "idle";
    const label = args.label
      ?.replace(/[^\p{L}\p{N} _.-]/gu, " ")
      .trim()
      .slice(0, 96);
    const signal = AbortSignal.any([exec.signal, lifetime.signal]);
    signal.throwIfAborted();
    starting++;
    try {
      const result = await agent.ctx.tools.execute({
        calls: [
          {
            type: "tool-call",
            id: ToolCallId("omo-" + randomUUID()),
            name: shell,
            arguments: JSON.stringify({
              command: args.command,
              description: label || "Run the requested OMO monitor",
              run_in_background: true,
            }),
          },
        ],
        signal,
        agent: exec.agent,
        toolStep: exec.toolStep,
      });
      for (const extra of result.additionalContexts) exec.deferContext(extra);
      const nested = result.results[0]?.result;
      if (!nested || nested.isError)
        throw Error(
          "monitor_start denied by DSH " +
            shell +
            ": " +
            (nested?.error.message ?? "unavailable"),
        );
      const handle = nested.value as { kind?: string; jobId?: string } | null;
      if (handle?.kind !== "background" || !handle.jobId)
        throw Error("Native background job unavailable.");
      const id = handle.jobId;
      const job = jobs.get(id, owner);
      if (
        job.owner !== owner ||
        job.kind !== shell ||
        job.label !== args.command ||
        owners.has(id)
      )
        throw Error("Unexpected DSH job identity.");
      if (closed || signal.aborted) {
        jobs.kill(id, owner, "monitor start cancelled");
        throw Error("monitor_start cancelled");
      }
      const row = new MonitorStream(
        {
          id,
          label: label || id,
          mode,
          startedAt: new Date(job.startedAt).toISOString(),
          status: "running",
        },
        opts,
        matches,
        (text, batch) => queue(id, text, !batch.stillRunning),
      );
      records.set(id, row);
      owners.set(id, owner);
      if (running(job)) {
        const timer = setTimeout(
          () => {
            try {
              stop(id, "OMO max_runtime_ms");
            } catch (e) {
              warn("monitor timeout: " + String(e));
            }
          },
          Math.max(1, opts.maxRuntimeMs - (Date.now() - job.startedAt)),
        );
        timer.unref();
        timers.set(id, timer);
        // The native controller skips its raw completion notice when a waiter
        // is collecting the same job. Never move the native job_output cursor.
        void jobs
          .wait(id, 2147483647, owner, lifetime.signal)
          .then(pump)
          .catch((e) => {
            if (!closed) warn("monitor wait: " + String(e));
          });
      }
      pump(job);
      const note =
        mode !== args.mode && args.mode !== undefined
          ? '\nnote: requested mode "live_safe" was coerced to "idle" because monitor.liveModeEnabled is false'
          : "";
      return (
        "Monitor started successfully.\n\nmonitor_id: " +
        id +
        "\nlabel: " +
        row.handle.label +
        "\nmode: " +
        mode +
        "\ncaps: max_monitors_per_session=" +
        opts.maxMonitorsPerSession +
        ", max_runtime_ms=" +
        opts.maxRuntimeMs +
        note +
        '\n\nTo stop this monitor, call monitor_stop with monitor_id="' +
        id +
        '".\n\noutput arrives automatically: do not poll'
      );
    } finally {
      starting--;
    }
  }
  const tools = [
    defineTool({
      name: "monitor_start",
      description:
        "Start a non-interactive " +
        shell +
        " monitor via DSH. Matching output arrives automatically. Use a short label without secrets.",
      parameters: {
        command: { type: "string", required: true },
        label: { type: "string" },
        mode: { type: "string", description: "idle (default) or live_safe" },
        match_pattern: {
          type: "string",
          description: "Optional JavaScript regex for delivered lines.",
        },
      },
      output,
      execute: start,
    }),
    defineTool({
      name: "monitor_list",
      host: "independent",
      description: "List monitors in this session. Commands are never shown.",
      parameters: { include_exited: { type: "boolean" } },
      output,
      async execute(args, exec) {
        if (exec.agent?.id !== owner || closed) return '{"monitors":[]}';
        return JSON.stringify({
          monitors: (args.include_exited
            ? [...records.values()]
            : active()
          ).map((row) => {
            const {
              matchedLines: matched,
              unmatchedLines: unmatched,
              droppedMatched,
              droppedUnmatched,
              bytesDropped,
              lastSequence,
            } = row.ring.getCounters();
            const { id, label, mode, startedAt, status } = row.handle;
            return {
              id,
              label,
              mode,
              startedAt,
              status,
              counters: {
                matched,
                unmatched,
                droppedMatched,
                droppedUnmatched,
                bytesDropped,
                lastSequence,
              },
            };
          }),
        });
      },
    }),
    defineTool({
      name: "monitor_output",
      host: "independent",
      description:
        "Read retained untrusted process output for this session, optionally restricted to matched, unmatched or all lines.",
      parameters: {
        monitor_id,
        stream: { type: "string" },
        since_sequence: { type: "integer" },
        limit: { type: "integer" },
      },
      output,
      async execute(args, exec) {
        const item = records.get(args.monitor_id);
        if (closed || !item || exec.agent?.id !== owner)
          return JSON.stringify({
            lines: [],
            counters: empty,
            error: "not_found",
          });
        const stream = args.stream ?? "all";
        if (stream !== "matched" && stream !== "unmatched" && stream !== "all")
          throw Error("Invalid monitor stream.");
        return JSON.stringify(
          item.query({
            stream,
            since_sequence: args.since_sequence,
            limit: args.limit,
          }),
        );
      },
    }),
    defineTool({
      name: "monitor_stop",
      host: "independent",
      description: "Stop a monitor owned by this session.",
      parameters: { monitor_id },
      output,
      async execute(args, exec) {
        const id = args.monitor_id;
        const denied =
          closed ||
          exec.agent?.id !== owner ||
          (owners.has(id) && owners.get(id) !== owner);
        const status = denied
          ? "denied"
          : stop(id, "OMO monitor_stop")
            ? "stopped"
            : "already-stopped";
        return JSON.stringify({ status, monitor_id: id });
      },
    }),
  ];
  return {
    tools,
    status: () => status,
    idle: () => queueMicrotask(deliver),
    dispose() {
      if (closed) return;
      closed = true;
      unsubscribe();
      for (const [id, row] of records) {
        clearTimeout(timers.get(id));
        owners.delete(id);
        row.dispose();
        if (row.handle.status === "running")
          try {
            jobs.kill(id, owner, "OMO disabled");
          } catch (e) {
            warn("monitor teardown: " + String(e));
          }
      }
      lifetime.abort();
      records.clear();
      timers.clear();
      pending.clear();
    },
  };
}
