import { hostShell } from "./platform.ts";

// Only known, server-qualified methods from dsh-mcp-client are read-only.
const readMethods: Record<string, readonly string[]> = {
  websearch: [
    "web_search_exa",
    "web_search",
    "websearch",
    "search",
    "tavily_search",
    "tavily-search",
    "brave_web_search",
  ],
  exa: ["web_search_exa"],
  "exa-ai": ["web_search_exa"],
  "exa-mcp": ["web_search_exa"],
  exa_mcp: ["web_search_exa"],
  tavily: ["tavily_search", "tavily-search"],
  context7: ["resolve-library-id", "query-docs", "get-library-docs"],
  grep_app: ["searchGitHub"],
  "grep-app": ["searchGitHub"],
  lsp: [
    // OmO's stdio MCP descriptors use the short names. Some DSH profiles
    // expose the same operations under their legacy prefixed aliases.
    "status",
    "diagnostics",
    "goto_definition",
    "find_references",
    "symbols",
    "prepare_rename",
    "lsp_status",
    "lsp_diagnostics",
    "lsp_goto_definition",
    "lsp_find_references",
    "lsp_symbols",
    "lsp_hover",
    "lsp_prepare_rename",
  ],
};
export function mcpServer(name: string) {
  return /^mcp__([A-Za-z0-9_-]{1,32}?)__.+$/.exec(name)?.[1];
}
export function serverNames(name: string, provider = "exa"): string[] {
  if (name === "websearch")
    return provider === "tavily"
      ? [name, "tavily"]
      : [name, "exa", "exa-ai", "exa-mcp", "exa_mcp"];
  if (name === "grep_app") return [name, "grep-app"];
  return [name];
}
export function searchTool(names: string[], provider = "exa") {
  for (const server of serverNames("websearch", provider)) {
    const found = names.find(
      (name) =>
        mcpServer(name) === server &&
        readOnlyMcp(name) &&
        !name.endsWith("__load_tools"),
    );
    if (found) return found;
  }
}
export function searchAuthFailure(name: string, body: string) {
  return (
    name === "web_search" &&
    /\bHTTP\s+401\b|authentication fails|invalid api key|WEB_PROVIDER_(?:UNAVAILABLE|UNUSABLE|NOT_FOUND)|configured web provider .* is (?:not registered|unavailable|not usable)/i.test(
      body,
    )
  );
}
export function fetchProviderUnavailable(name: string, body: string) {
  // A single target (e.g. an origin 429 or an unsupported PDF) does not
  // invalidate the fetch provider. Only react to DSH's own provider errors.
  return (
    name === "web_fetch" &&
    /^(?:Error:\s*)?(?:WEB_PROVIDER_(?:UNAVAILABLE|UNUSABLE|NOT_FOUND)\b|configured web provider [^\r\n]+ is (?:not registered|unavailable|not usable)\b)/i.test(
      body.trim(),
    )
  );
}
// Both native commands and the code worker use the Windows workspace grant.
// A user command's nonzero exit status or a normal file error is insufficient.
export const workspaceRunners = ["pwsh", "bash", "cua_run_code"] as const;
// A native file replacement can fail after preparing the new version. Its
// error does not prove which revision remains. Never advise bypassing a denial.
export function replacementUncertain(name: string, body: string) {
  return /^(?:write|edit|multiedit|apply_patch|write_file|edit_file)$/.test(name) &&
    /\b(?:ReplaceFileW|MoveFileExW|rename)\b/i.test(body) &&
    /\b(?:EIO|EBUSY|ETIMEDOUT|Win32 (?:32|117[567]))\b/i.test(body) &&
    !/(?:denied|rejected|EACCES|EPERM|Win32 5\b|拒绝|无权限)/i.test(body);
}
export const replacementGuide =
  "File replacement failed. Read the affected file again before acting. If already correct, verify and stop. If unchanged and still authorized, try one contextual native edit or patch, then verify the saved revision. If changed unexpectedly, unreadable or still failing, preserve the file and report the gap. Never delete, change permissions, use a shell or delegate to bypass this failure.";

export function workspaceGrantFailed(name: string, body: string) {
  if (!workspaceRunners.some((tool) => name === tool)) return false;
  let error = body.trim().replace(/^Error:\s*/i, "");
  if (name === "cua_run_code")
    error = error.replace(/^code run failed \(worker-exit\):\s*/i, "");
  return /^sandbox-local: windows-acl workspace grant failed: Win32Error: SetNamedSecurityInfoW failed \(Win32 5\): grantWrite\([^\r\n]+\)\. The command did not run\b/i.test(
    error,
  );
}
export const sandboxFailureGuide =
  "DSH could not start the Windows sandbox. No command ran. Native shell and code execution are unavailable in this workspace for this request. Use permitted file tools. Do not repair permissions, seek elevation or retry via other agents or terminals. Report unverified checks. For tables, prefer available spreadsheet features. Reconcile groups and missing values to the requested total. Never extrapolate from a truncated preview or hand-sum large tables. Omit figures you cannot verify.";

export function incompleteLocalSearch(name: string, body: string) {
  if (name !== "glob" && name !== "grep") return false;
  const error = body.trim().replace(/^Error:\s*/i, "");
  return (
    /^tool call timed out after \d+ms$/i.test(error) ||
    error.startsWith(name + " produced more raw output than the subprocess seam retained")
  );
}

// Locally registered tools may survive an inherited catalog restriction.
// Decline those calls before DSH turns an "ask" decision into a dialog.
export function sandboxDenial(
  name: string,
  decision: string,
  failed: ReadonlySet<string> | undefined,
  cwd: string,
) {
  if (
    (decision === "ask" || decision === "allow") &&
    failed?.has(cwd) &&
    workspaceRunners.some((runner) => name === runner)
  )
    return { kind: "deny" as const, reason: sandboxFailureGuide };
}
export function searchRateLimit(name: string, body: string) {
  return (
    (name === "web_search" ||
      (readOnlyMcp(name) &&
        !name.endsWith("__load_tools") &&
        !name.startsWith("mcp__lsp__"))) &&
    /\b429\b|rate[ -]limit|too many (?:requests|r\b)/i.test(body)
  );
}
export function readOnlyMcp(name: string): boolean {
  const server = mcpServer(name);
  if (!server || !Object.hasOwn(readMethods, server)) return false;
  const method = name.slice(server.length + 7);
  return method === "load_tools" || readMethods[server].includes(method);
}
export function isDisabledMcp(name: string, disabled?: string[]) {
  if (disabled?.some((id) => id && name.startsWith("mcp__" + id + "__")))
    return true;
  const server = mcpServer(name);
  return (
    !!server &&
    !!disabled?.some(
      (id) =>
        (id === "websearch" &&
          (server === "tavily" || serverNames(id).includes(server))) ||
        (id === "grep_app" && server === "grep-app"),
    )
  );
}
export function nativeToolGuide(
  names: string[],
  presets: string[] = [],
  provider = "exa",
) {
  const available = names.filter(readOnlyMcp);
  const lines = [];
  if (names.includes("glob"))
    lines.push(
      "DSH glob matches files. Even * and *.ts recurse. Narrow path first. For a known root file use read directly. Avoid broad recursive file searches through dependencies or build outputs. No matches cannot establish absence, directory emptiness or complete coverage.",
    );
  if (names.includes("omo_directory"))
    lines.push("Use omo_directory for direct entries, dot names and empty folders. For files grouped by immediate subdirectory prefer child_file_suffix over a script. Count matchingFiles and directoriesWithMatches separately, check unknowns and nextOffset.");
  if (names.includes("edit") || names.includes("apply_patch"))
    lines.push("For existing files prefer a targeted native edit or one contextual patch over a full overwrite. Batch related changes to the same file. After a mismatch refresh only the affected range. Check the final diff and decisive facts once.");
  const search = searchTool(available, provider);
  if (search && !names.includes("web_search"))
    lines.push(
      "Use " +
        search +
        " for public web searches. Never send private data. Avoid duplicate queries across agents. If rate limited, do not retry in a loop. Follow up with web_fetch on known URLs when available.",
    );
  if (search && names.includes("web_search"))
    lines.push(
      "For public web searches, prefer the configured DSH web_search. If it is unavailable, use " +
        search +
        " for public queries only. Do not repeat failed searches or send private content to another service.",
    );
  if (names.includes("omo_mcp") && presets.length)
    lines.push(
      "If an OmO MCP tool is missing, call omo_mcp with server set to one of " +
        presets.join(", ") +
        " and use the returned native tools on the next step. websearch is for public web search, context7 for library documentation and grep_app for public GitHub code.",
    );
  if (available.length)
    lines.push(
      "For OmO websearch, Context7, grep.app or LSP operations use the matching DSH MCP tool names: " +
        available.join(", ") +
        ". Use load_tools for an on-demand server first.",
    );
  if (names.includes("look_at"))
    lines.push(
      "Use look_at for delegated media extraction with a goal and a local file_path, file_paths, image_data or image_data_list. This routes to Multimodal-Looker. For PDF and Office files use pages or sheet and range. Rendering requires DSH office and an image-capable route.",
    );
  if (names.includes("read_image"))
    lines.push(
      "Use the native read_image tool for images." +
        (names.includes("subagent")
          ? " For delegated visual analysis, use multimodal-looker with the file path and analysis goal."
          : ""),
    );
  const shell = names.includes(hostShell())
    ? hostShell()
    : names.find((name) => name === "pwsh" || name === "bash");
  if (shell && names.includes("read"))
    lines.push(
      "Prefer the available native file tools for inspection. Use a shell for computation, builds or tests when useful. A sandbox failure does not authorize permission repairs or escalation.",
    );
  if (shell && names.includes("job_output"))
    lines.push(
      `Use DSH ${shell} with run_in_background for long commands, then job_output, job_list or job_kill to inspect or stop your own jobs.`,
    );
  if (
    ["open", "send", "read", "list", "close"].every((method) =>
      names.includes("terminal_" + method),
    )
  )
    lines.push(
      "For interactive_bash use DSH terminal_open, terminal_send, terminal_read and terminal_list. Reuse the terminal sessionId for each step. Call terminal_close after finishing, and respect the host's permission rules.",
    );
  return lines.join("\n");
}
