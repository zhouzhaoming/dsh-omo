import { defineTool } from "@deepseek-ai/dsh-tools";
import { transcript, type SessionReader } from "./session-query";

interface Child {
  id: string;
  parentId: string;
  kind: string;
  activity: "running" | "inactive";
  name?: string;
}
interface SessionLink {
  parent?: string;
  role: string;
  category?: string;
}
interface Event {
  id: string;
  parentSessionId: string;
}
interface Input {
  task_id: string;
  block?: boolean;
  timeout?: number;
  full_session?: boolean;
  message_limit?: number;
  include_tool_results?: boolean;
}
interface Control {
  listDescendants(id: string, signal: AbortSignal): Promise<Child[]>;
  interrupt(
    id: string,
    auth: { kind: "ancestor"; agent: { id: string } },
  ): void;
}
interface Parent {
  id: string;
}
interface Services {
  subagents: Control;
  on(name: "subagent/end", callback: (event: Event) => void): () => void;
}
const stringOutput = {
  schema: { type: "string" as const },
  render: (_args: unknown, text: string) => [{ type: "text" as const, text }],
};
/** Native DSH session ids serve as task ids. Never authorize by id alone. */
export function backgroundTools(
  ctx: Services,
  parent: Parent,
  query: SessionReader,
  lookup: (id: string) => SessionLink | undefined,
  stop?: (id: string) => void,
  details?: (
    id: string,
  ) => { elapsedMs: number; timeoutReason?: string } | undefined,
) {
  const rows = async (signal: AbortSignal) =>
    (await ctx.subagents.listDescendants(parent.id, signal)).filter(
      (c) =>
        c.kind === "child" &&
        c.parentId === parent.id &&
        lookup(c.id)?.parent === parent.id,
    );
  async function get(id: string, signal: AbortSignal) {
    const entry = (await rows(signal)).find((c) => c.id === id);
    if (!entry) throw Error("未找到属于当前会话的 OMO 子任务。");
    return entry;
  }
  async function output(args: Input, signal: AbortSignal) {
    signal.throwIfAborted();
    let settle!: () => void;
    const done = new Promise<void>((r) => {
      settle = r;
    });
    const off = ctx.on("subagent/end", (e) => {
      if (e.id === args.task_id && e.parentSessionId === parent.id) settle();
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      signal.addEventListener("abort", settle, { once: true });
      let row = await get(args.task_id, signal);
      if (row.activity === "running" && args.block) {
        timer = setTimeout(
          settle,
          Math.min(600000, Math.max(0, args.timeout ?? 60000)),
        );
        await done;
        signal.throwIfAborted();
        row = await get(args.task_id, signal);
      }
      const { session, events } = await query.readSession(row.id);
      signal.throwIfAborted();
      if (session.id !== row.id || session.parentSession !== parent.id)
        throw Error("原生子任务归属不匹配。");
      const limit = Math.min(200, Math.max(1, args.message_limit ?? 50));
      const messages = transcript(events);
      const last = events.findLast((e) => e.type === "turn/end")?.data.reason
        ?.kind;
      const answer = messages.findLast((m) => m.role === "assistant")?.text;
      const link = lookup(row.id);
      return JSON.stringify({
        task_id: row.id,
        agent: link?.role,
        ...(link?.category ? { category: link.category } : {}),
        name: row.name,
        ...details?.(row.id),
        status: row.activity === "running" ? "running" : (last ?? "inactive"),
        ...(args.full_session
          ? { messages: messages.slice(-limit) }
          : { output: answer }),
        ...(args.include_tool_results
          ? {
              tools: events
                .filter((e) => e.type === "tool/result")
                .slice(-limit)
                .map((e) => ({
                  seq: e.seq,
                  text: e.data.message?.content
                    ?.filter((c) => c.type === "text")
                    .map((c) => c.text)
                    .join("\n")
                    .slice(0, 2400),
                })),
            }
          : {}),
      });
    } finally {
      off();
      signal.removeEventListener("abort", settle);
      if (timer) clearTimeout(timer);
    }
  }
  return [
    defineTool({
      name: "background_output",
      host: "independent",
      description:
        "Get a direct OMO child result from DSH. task_id is the session_id returned by subagent. Prefer parent notifications for background completion.",
      parameters: {
        task_id: { type: "string", required: true },
        block: { type: "boolean" },
        timeout: {
          type: "integer",
          description: "Milliseconds, maximum 600000.",
        },
        full_session: { type: "boolean" },
        message_limit: { type: "integer" },
        include_tool_results: { type: "boolean" },
      },
      output: {
        ...stringOutput,
        presentationMeta: (_args, value: string) => {
          const { task_id: id, agent, category } = JSON.parse(value);
          return {
            sessionId: id,
            taskId: id,
            backgroundTaskId: id,
            ...(agent ? { agent } : {}),
            ...(category ? { category } : {}),
          };
        },
      },
      isConcurrencySafe: () => true,
      execute: (args, exec) => output(args, exec.signal),
    }),
    defineTool({
      name: "background_cancel",
      host: "independent",
      description:
        "Interrupt the active turn of the specified direct OMO child in DSH. Use all=true only to cancel all active direct OMO children. Existing sessions remain available.",
      parameters: {
        taskId: { type: "string", description: "session_id from subagent" },
        all: { type: "boolean" },
      },
      output: stringOutput,
      async execute(args, exec) {
        if (!!args.taskId === !!args.all)
          throw Error("请指定一个 taskId 或 all=true。");
        const selected = args.taskId
          ? [await get(args.taskId, exec.signal)]
          : await rows(exec.signal);
        const running = selected.filter((row) => row.activity === "running");
        for (const row of running) {
          exec.signal.throwIfAborted();
          if (stop) stop(row.id);
          else
            ctx.subagents.interrupt(row.id, {
              kind: "ancestor",
              agent: parent,
            });
        }
        return JSON.stringify({ requested: running.map((row) => row.id) });
      },
    }),
  ];
}
