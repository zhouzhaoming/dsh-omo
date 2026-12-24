import { randomUUID } from "node:crypto";
import { ToolCallId } from "@deepseek-ai/dsh-llm";
import {
  defineTool,
  type ToolBatchInput,
  type ToolBatchResult,
  type ToolRunContext,
} from "@deepseek-ai/dsh-tools";
import {
  BUILTIN_MCP_TOOL_HINTS,
  SKILL_MCP_DESCRIPTION,
  parseSkillMcpArguments,
} from "@dsh-omo/upstream";
import {
  filterSkillOutput,
  routeSkillOperation,
  skillBindings,
  type Operation,
} from "./skill-mcp-routing.ts";
import { canRead } from "./policy.ts";
import type { Settings } from "../config.ts";

type Agent = NonNullable<ToolBatchInput["agent"]> & {
  ctx: { tools: { execute(input: ToolBatchInput): Promise<ToolBatchResult> } };
};
type Server = {
  name: string;
  configured: boolean;
  status: { state: string; attempt?: number };
};
type Manager = {
  list(): Server[];
  watch(signal: AbortSignal): AsyncIterable<Server[]>;
};
// ToolStep.capture happens before agent/pre-step. Wait only on the first
// connection of declared servers, never credentials, OAuth or reconnects.
export async function awaitSkillServers(
  manager: Manager | undefined,
  s: Settings,
  skills: ReadonlySet<string>,
  role: string,
  signal: AbortSignal,
) {
  if (!manager || !skills.size || !s.skillDefinitions) return;
  const servers = new Set<string>();
  for (const { server, binding } of skillBindings(s, skills, role).values()) {
    servers.add(server);
    for (const id of Object.values(binding.cdpServers ?? {}))
      if (!s.disabledMcps?.includes(id)) servers.add(id);
  }
  if (!servers.size) return;
  const waiting = (rows: Server[]) =>
    rows.some(
      (row) =>
        row.configured &&
        servers.has(row.name) &&
        row.status.state === "connecting" &&
        row.status.attempt === 0,
    );
  if (!waiting(manager.list())) return;
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(3500)]);
  for await (const rows of manager.watch(deadline)) if (!waiting(rows)) break;
}
type Options = {
  agent: Agent;
  role: string;
  settings: () => Settings;
  current: () => boolean;
  excluded: (skill: string) => boolean;
  registered: Set<string>;
  manager: () => Manager | undefined;
  readOnly: boolean;
};

const text = { type: "string" } as const;
export function skillMcpTool(opts: Options) {
  const { agent, registered, role } = opts;
  const bindings = () => {
    const routes = skillBindings(opts.settings(), registered, role);
    for (const [alias, row] of routes)
      if (opts.excluded(row.skill)) routes.delete(alias);
    return routes;
  };
  const entries = [...bindings()];
  if (!entries.length) return;
  const catalog = entries
    .map(([key, { skill }]) => key + " (" + skill + ")")
    .join(", ");
  async function run(input: Operation, exec: ToolRunContext) {
    exec.signal.throwIfAborted();
    if (!opts.current() || exec.agent !== agent)
      throw Error("No active OMO skill session.");
    const target = bindings().get(input.mcp_name);
    if (!target) {
      if (Object.hasOwn(BUILTIN_MCP_TOOL_HINTS, input.mcp_name))
        throw Error("Use the native DSH MCP tools for this built-in server.");
      throw Error("MCP server not declared in an enabled skill for this role.");
    }
    let args;
    try {
      args = parseSkillMcpArguments(input.arguments);
    } catch {
      throw Error(
        "Invalid arguments JSON. Expected an object or a JSON object string.",
      );
    }
    if (Array.isArray(args))
      throw Error("MCP arguments must be a JSON object.");
    const { server, name, payload } = routeSkillOperation(
      input,
      target,
      args,
      opts.settings().disabledMcps,
    );
    const instance = opts
      .manager()
      ?.list()
      .find((row) => row.configured && row.name === server);
    if (instance?.status.state !== "connected")
      throw Error(
        "DSH MCP server is not connected: " +
          server +
          " (" +
          (instance?.status.state ?? "unavailable") +
          ").",
      );
    if (opts.readOnly && !canRead(name))
      throw Error("This OmO role has read-only tool permissions.");
    // Never call an MCP executor directly. A new call must be admitted through
    // the same model step, agent scope, approvals, guards and result policies.
    const batch: ToolBatchResult = await agent.ctx.tools.execute({
      agent: exec.agent,
      signal: exec.signal,
      toolStep: exec.toolStep,
      calls: [
        {
          id: ToolCallId("omo-skill-mcp-" + randomUUID()),
          type: "tool-call",
          name,
          arguments: JSON.stringify(payload),
        },
      ],
    });
    for (const c of batch.additionalContexts) exec.deferContext(c);
    exec.signal.throwIfAborted();
    const result = batch.results[0]?.result;
    if (!result || result.isError)
      throw Error(
        "DSH " + name + " failed: " + (result?.error.message ?? "no result"),
      );
    if (batch.concluded) exec.concludeTurn();
    if (!opts.current())
      throw Error("OMO skill context changed during MCP execution.");
    // The host projection masks binary resources, applies post-execute
    // replacements and controls image delivery. Never copy raw image bytes.
    const content = result.content;
    let output: string;
    if (input.resource_name) {
      const body = content
        .map((c) => (c.type === "text" ? c.text : ""))
        .join("\n");
      const prefix = "MCP server: " + server + "\n";
      output = body;
      if (body.startsWith(prefix)) {
        const value = body.slice(prefix.length);
        try {
          output = JSON.stringify(JSON.parse(value), null, 2);
        } catch {
          output = value;
        }
      }
    } else {
      const value = result.value;
      const structured =
        value && typeof value === "object" && !Array.isArray(value)
          ? value.structuredContent
          : undefined;
      const projection = content.map((c) =>
        c.type === "text" ? c : { type: c.type },
      );
      output = JSON.stringify(
        structured === undefined
          ? projection
          : { content: projection, structuredContent: structured },
        null,
        2,
      );
    }
    return filterSkillOutput(output, input.grep);
  }
  return defineTool({
    name: "skill_mcp",
    host: "independent",
    description:
      SKILL_MCP_DESCRIPTION +
      " Enabled DSH skill bindings: " +
      catalog +
      ". Only declared servers and registered DSH operations are available. Load on-demand tools through DSH before invoking them. Use grep for case-insensitive line filtering.",
    parameters: {
      mcp_name: { ...text, required: true },
      tool_name: {
        ...text,
        description: "Original MCP tool name, without the DSH prefix.",
      },
      resource_name: { ...text, description: "MCP resource URI." },
      prompt_name: {
        ...text,
        description:
          "Prompt name, only for an explicitly bound DSH prompt tool.",
      },
      arguments: {
        oneOf: [text, { type: "object", additionalProperties: true }],
      },
      grep: text,
      cdp_url: {
        ...text,
        description:
          "Only a CDP endpoint already mapped to a configured DSH server.",
      },
    },
    output: {
      schema: text,
      render: (_args, value: string) => [{ type: "text", text: value }],
    },
    execute: (args, exec) => run(args as Operation, exec),
  });
}
