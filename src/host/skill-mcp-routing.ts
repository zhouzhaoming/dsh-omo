import { createHash } from "node:crypto";
import { createContext, Script } from "node:vm";
import type { Settings, SkillMcpBinding } from "../config.ts";

export interface Operation {
  mcp_name: string;
  tool_name?: string;
  resource_name?: string;
  prompt_name?: string;
  arguments?: string | Record<string, unknown>;
  grep?: string;
  cdp_url?: string;
}
interface Destination {
  skill: string;
  binding: SkillMcpBinding;
  server: string;
  allowedTools?: string[];
}
const valid = (s: string) =>
  /^[A-Za-z0-9_-]{1,32}$/.test(s) && !s.includes("__") && !s.endsWith("_");

// Match dsh-mcp-client's public name, including punctuation and long names.
// Never let a model-provided delimiter select a different server namespace.
export function mcpToolName(server: string, raw: string) {
  if (
    !valid(server) ||
    !raw.trim() ||
    raw.includes("__") ||
    raw.startsWith("_") ||
    raw.includes("\0")
  )
    throw Error("Ambiguous MCP tool or server name.");
  const full = "mcp__" + server + "__" + raw;
  const normalized = full.replace(/[^A-Za-z0-9_-]/g, "_");
  if (normalized === full && full.length <= 64) return full;
  const suffix = createHash("sha256")
    .update(server + "\0" + raw)
    .digest("hex")
    .slice(0, 12);
  return normalized.slice(0, 51) + "_" + suffix;
}

export function skillBindings(
  s: Settings,
  registered: ReadonlySet<string>,
  role: string,
) {
  const routes = new Map<string, Destination>();
  for (const skill of registered) {
    const def = s.skillDefinitions?.[skill];
    if (
      !def?.mcp ||
      def.disabled ||
      s.disabledSkills?.includes(skill) ||
      (s.enabledSkills?.length && !s.enabledSkills.includes(skill)) ||
      (def.agent && def.agent !== role) ||
      (def.allowedTools && !def.allowedTools.includes("skill_mcp"))
    )
      continue;
    for (const [name, binding] of Object.entries(def.mcp)) {
      const server = binding.server ?? name;
      if (
        routes.has(name) ||
        !valid(name) ||
        !valid(server) ||
        s.disabledMcps?.includes(name) ||
        s.disabledMcps?.includes(server)
      )
        continue;
      routes.set(name, {
        skill,
        binding,
        server,
        allowedTools: def.allowedTools,
      });
    }
  }
  return routes;
}

export function routeSkillOperation(
  input: Operation,
  target: Destination,
  args: Record<string, unknown>,
  disabled?: string[],
) {
  const { tool_name, resource_name, prompt_name, cdp_url } = input;
  if (
    [tool_name, resource_name, prompt_name].filter((v) => v?.trim()).length !==
      1 ||
    [tool_name, resource_name, prompt_name].some(
      (v) => v !== undefined && !v.trim(),
    )
  )
    throw Error(
      "Specify exactly one of tool_name, resource_name, or prompt_name.",
    );
  let server = target.server;
  if (cdp_url !== undefined) {
    const configured = target.binding.cdpServers;
    if (!cdp_url || !configured || !Object.hasOwn(configured, cdp_url))
      throw Error(
        "No DSH MCP server is bound to that CDP endpoint. Configure the endpoint in DSH first.",
      );
    server = configured[cdp_url];
  }
  if (
    !valid(server) ||
    disabled?.includes(server) ||
    disabled?.includes(input.mcp_name)
  )
    throw Error("MCP server not available to this skill.");
  let name: string;
  let payload: Record<string, unknown>;
  if (resource_name) {
    name = "read_mcp_resource";
    payload = { server, uri: resource_name };
  } else if (prompt_name) {
    if (!target.binding.promptTool)
      throw Error(
        "DSH has no prompts/get operation. This skill has no registered prompt tool.",
      );
    name = mcpToolName(server, target.binding.promptTool);
    payload = {
      name: prompt_name,
      arguments: Object.fromEntries(
        Object.entries(args).map(([key, v]) => [key, String(v)]),
      ),
    };
  } else {
    name = mcpToolName(server, tool_name!);
    payload = args;
  }
  if (target.allowedTools && !target.allowedTools.includes(name))
    throw Error("OMO skill does not allow tool: " + name);
  return { name, server, payload };
}

// Preserve OmO's case-insensitive, whole-line grep and invalid-pattern fallback.
// Run the entire filter within one deadline, including all lines.
const filterScript = new Script(
  'const re = new RegExp(pattern,"i"); output.split("\\n").filter(line=>re.test(line)).join("\\n")',
);
export function filterSkillOutput(output: string, pattern?: string) {
  if (!pattern) return output;
  if (pattern.length > 4096) throw Error("MCP grep pattern too long");
  const context = createContext(
    { pattern, output },
    { codeGeneration: { strings: false, wasm: false } },
  );
  try {
    const value = filterScript.runInContext(context, {
      timeout: 100,
    }) as string;
    return value || "[grep] No lines matched pattern: " + pattern;
  } catch (e) {
    if (e && typeof e === "object" && "name" in e && e.name === "SyntaxError")
      return output;
    throw Error("MCP grep exceeded the processing limit");
  }
}
