import { basename } from "node:path";
import { hostShell } from "./platform.ts";
import { randomUUID } from "node:crypto";
import { ToolCallId } from "@deepseek-ai/dsh-llm";
import type { ToolBatchInput, ToolBatchResult } from "@deepseek-ai/dsh-tools";
import {
  resolveGateway,
  validateGatewayUrl,
  interpolateInstruction,
  mapRawEventToOpenClawEvents,
} from "@dsh-omo/upstream";
import type { GatewaySettings } from "../config";

type Agent = NonNullable<ToolBatchInput["agent"]> & {
  ctx: { tools: { execute(input: ToolBatchInput): Promise<ToolBatchResult> } };
};
type EventName = "session.created" | "session.idle" | "session.deleted";
type Variables = Record<string, string | undefined>;
export function resolveHook(
  config: GatewaySettings | undefined,
  raw: EventName,
) {
  if (!config?.enabled || !config.hooks || !config.gateways) return;
  for (const event of mapRawEventToOpenClawEvents(raw)) {
    if (!Object.hasOwn(config.hooks, event)) continue;
    const hook = config.hooks[event];
    if (!hook || !Object.hasOwn(config.gateways, hook.gateway)) continue;
    const gateway = config.gateways[hook.gateway];
    if (gateway.type === "command" && !gateway.command?.length) continue;
    const route = resolveGateway(config, event);
    if (route) return { ...route, event };
  }
}
export function gatewayCommand(
  argv: string[],
  vars: Variables,
  shell: "pwsh" | "bash",
) {
  // Only arguments may contain placeholders. Do not run a templated shell program.
  if (!argv.length || !argv[0] || /[{}]/.test(argv[0]))
    throw Error("invalid executable");
  const parts = argv.map((item, i) => {
    const word = i === 0 ? item : interpolateInstruction(item, vars);
    if (/[\r\n\0\u2018-\u201f]/.test(word)) throw Error("invalid argument");
    return "'" + word.replaceAll("'", shell === "pwsh" ? "''" : "'\\''") + "'";
  });
  return (shell === "pwsh" ? "& " : "") + parts.join(" ");
}
export function bindGateway(
  gateway: () => GatewaySettings | undefined,
  warn: (reason: string) => void,
) {
  const jobs = new Set<Promise<void>>();
  const lifetime = new AbortController();
  async function dispatch(agent: Agent, raw: EventName, turn?: AbortSignal) {
    const route = resolveHook(gateway(), raw);
    if (!route || lifetime.signal.aborted) return;
    const { event, gateway: g } = route;
    const context = {
      sessionId: String(agent.id),
      projectPath: agent.session.header.cwd,
    };
    const projectName = context.projectPath
      ? basename(context.projectPath)
      : undefined;
    const timestamp = new Date().toISOString();
    const variables = { ...context, projectName, timestamp, event };
    const instruction = interpolateInstruction(route.instruction, variables);
    const wait = AbortSignal.timeout(
      g.timeout ?? (g.type === "command" ? 5000 : 10000),
    );
    const signal = AbortSignal.any([
      lifetime.signal,
      wait,
      ...(turn ? [turn] : []),
    ]);
    try {
      if (g.type === "command") {
        const shell = hostShell();
        const command = gatewayCommand(
          g.command!,
          { ...variables, instruction },
          shell,
        );
        const result = await agent.ctx.tools.execute({
          agent,
          signal,
          calls: [
            {
              type: "tool-call",
              id: ToolCallId("omo-" + randomUUID()),
              name: shell,
              arguments: JSON.stringify({
                command,
                description: "OMO OpenClaw · " + event,
              }),
            },
          ],
        });
        const output = result.results[0]?.result;
        const info =
          output && !output.isError
            ? (output.value as {
                kind?: string;
                exitCode?: number;
                timedOut?: boolean;
                aborted?: boolean;
              })
            : undefined;
        if (
          !info ||
          info.kind !== "foreground" ||
          info.exitCode !== 0 ||
          info.aborted ||
          info.timedOut
        )
          throw Error("shell denied or unavailable");
      } else {
        if (!g.url || !validateGatewayUrl(g.url))
          throw Error("invalid destination");
        const dest = new URL(g.url);
        if (dest.username || dest.password) throw Error("credentials in URL");
        const response = await fetch(dest, {
          method: g.method ?? "POST",
          redirect: "error",
          signal,
          headers: { "Content-Type": "application/json", ...g.headers },
          body: JSON.stringify({
            ...variables,
            instruction,
            text: instruction,
            context,
          }),
        });
        await response.body?.cancel();
        if (!response.ok) throw Error("gateway rejected");
      }
    } catch {
      // No destination, credentials, template values or tool stderr in diagnostics.
      if (!lifetime.signal.aborted && !turn?.aborted)
        warn(
          "OMO OpenClaw " + raw + " " + (wait.aborted ? "timeout" : "failed"),
        );
    }
  }
  function send(agent: Agent, raw: EventName, turn?: AbortSignal) {
    if (!gateway()?.enabled || lifetime.signal.aborted || turn?.aborted) return;
    const job = dispatch(agent, raw, turn).catch(() =>
      warn("OMO OpenClaw " + raw + " failed"),
    );
    jobs.add(job);
    void job.finally(() => jobs.delete(job));
    return job;
  }
  async function close() {
    lifetime.abort();
    await Promise.allSettled(jobs);
  }
  return { send, close };
}
