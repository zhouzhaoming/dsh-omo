import type { PermissionAction, Permissions } from "../config.ts";
import { isDeepStrictEqual } from "node:util";
import { isAbsolute } from "node:path";
import type { WorkspaceFS } from "./files.ts";

interface ScopeCall {
  name: string;
  arguments: Record<string, unknown>;
  signal: AbortSignal;
  host?: unknown;
}
export function paths({ name, arguments: args }: ScopeCall): string[] | undefined {
  if (name === "omo_directory")
    return typeof args.path === "string" ? [args.path] : [];
  if (name === "document_render" || name === "document_convert")
    return typeof args.input === "string" ? [args.input] : [];
  if (name === "read_image")
    return typeof args.file_path === "string" ? [args.file_path] : [];
  if (name === "apply_patch") {
    if (typeof args.input !== "string") return [];
    return [
      ...args.input.matchAll(
        /^\s*\*\*\* (?:Add File|Update File|Delete File|Move to):[ \t]*(.+)$/gm,
      ),
    ].map((match) => match[1].trim());
  }
  if (name === "glob" || name === "grep") {
    const target = [typeof args.path === "string" ? args.path : "."];
    const pattern = args.pattern;
    if (
      name === "glob" &&
      typeof pattern === "string" &&
      (isAbsolute(pattern) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(pattern))
    )
      return [];
    return target;
  }
  if (
    !/^(?:read|write|edit|write_file|edit_file|multiedit|str_replace_editor|look_at|lsp_\w+|ast_grep_\w+)$/.test(
      name,
    )
  )
    return;
  if (name === "look_at") {
    if (Array.isArray(args.file_paths))
      return args.file_paths.every((p) => typeof p === "string")
        ? args.file_paths
        : [];
    if (!args.file_path && !args.path) return;
  }
  const file = args.file_path ?? args.path ?? args.filePath;
  if (Array.isArray(args.paths))
    return args.paths.every((p) => typeof p === "string") ? args.paths : [];
  return typeof file === "string" ? [file] : [];
}
// Resolve through the same realpath-aware DSH service as file tools. No
// guessed local equivalence for a remote host or unrecognized patch syntax.
export async function outsideWorkspace(
  exec: ScopeCall,
  fs: Pick<WorkspaceFS, "resolve" | "contains"> | undefined,
  cwd?: string,
) {
  const names = paths(exec);
  if (!names) return false;
  if (!fs || !cwd || exec.host || !names.length) return true;
  const options = { cwd, signal: exec.signal };
  try {
    const root = await fs.resolve(".", options);
    for (const path of new Set(names)) {
      if (
        !path ||
        /^~(?:[\\/]|$)/.test(path) ||
        !fs.contains(root, await fs.resolve(path, options))
      )
        return true;
    }
    return false;
  } catch {
    exec.signal.throwIfAborted();
    return true;
  }
}
/** Only the policy check is local. DSH retains its repeat warnings and approvals. */
export class RepeatPermission {
  private previous?: Pick<ScopeCall, "name" | "arguments">;
  private count = 0;
  clear() {
    this.previous = undefined;
    this.count = 0;
  }
  repeated({ name, arguments: args }: Pick<ScopeCall, "name" | "arguments">) {
    const same =
      this.previous?.name === name &&
      isDeepStrictEqual(this.previous.arguments, args);
    this.previous = { name, arguments: args };
    this.count = same ? this.count + 1 : 1;
    return this.count >= 3;
  }
}

function family(name: string) {
  if (
    /^(write|edit|apply_patch|write_file|edit_file|multiedit|str_replace_editor)$/.test(
      name,
    )
  )
    return "edit";
  if (
    /^(pwsh|bash|monitor_start|(?:user_)?terminal(?:_\w+)?|interactive_bash|shell|exec_command)$/.test(
      name,
    )
  )
    return "bash";
  if (name === "subagent") return "task";
  if (name === "web_fetch") return "webfetch";
  return name;
}

// Only a wildcard is special. Avoid passing config patterns to RegExp.
// Last matching command rule wins as in OpenCode.
function matches(pattern: string, command: string): boolean {
  if (!pattern.includes("*")) return pattern === command;
  const parts = pattern.split("*");
  const first = parts.shift()!;
  const last = parts.pop()!;
  if (!command.startsWith(first) || !command.endsWith(last)) return false;
  let index = first.length;
  for (const part of parts) {
    const found = command.indexOf(part, index);
    if (found === -1) return false;
    index = found + part.length;
  }
  return index <= command.length - last.length;
}

export function toolPermission(
  permissions: Permissions | undefined,
  name: string,
  args: Record<string, unknown> = {},
): PermissionAction | undefined {
  if (!permissions) return;
  const key = family(name);
  const spec = permissions[name] ?? permissions[key] ?? permissions["*"];
  if (typeof spec === "string" || spec === undefined) return spec;
  // A persistent terminal accepts fragments and interactive stdin. A rule
  // over complete command lines cannot safely evaluate those fragments.
  // Require an explicit terminal tool rule under a scoped command policy.
  if (
    key !== "bash" ||
    /^(?:user_)?terminal_/.test(name) ||
    typeof args.command !== "string"
  )
    return "deny";
  let action =
    typeof permissions["*"] === "string" ? permissions["*"] : undefined;
  for (const [pattern, value] of Object.entries(spec)) {
    if (matches(pattern, args.command)) action = value;
  }
  return action;
}
