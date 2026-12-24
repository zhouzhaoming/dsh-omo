// Use the server-qualified names owned by dsh-mcp-client. Never register an
// additional server or infer safety from a tool's raw name alone.
const readMethods: Record<string, readonly string[]> = {
  websearch: [
    "web_search_exa",
    "web_search",
    "websearch",
    "search",
    "tavily_search",
    "brave_web_search",
  ],
  context7: ["resolve-library-id", "query-docs", "get-library-docs"],
  grep_app: ["searchGitHub"],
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
function mcpServer(name: string) {
  return /^mcp__([A-Za-z0-9_-]{1,32}?)__.+$/.exec(name)?.[1];
}
export function readOnlyMcp(name: string): boolean {
  const server = mcpServer(name);
  if (!server || !Object.hasOwn(readMethods, server)) return false;
  const method = name.slice(server.length + 7);
  return method === "load_tools" || readMethods[server].includes(method);
}
export function isDisabledMcp(name: string, disabled?: string[]) {
  return !!disabled?.some((id) => id && name.startsWith("mcp__" + id + "__"));
}
export function nativeToolGuide(names: string[]) {
  const available = names.filter(readOnlyMcp);
  const lines = [];
  if (available.length)
    lines.push(
      "For OmO websearch, Context7, grep.app or LSP operations use the matching DSH MCP tool names: " +
        available.join(", ") +
        ". Use load_tools for an on-demand server first.",
    );
  if (names.includes("look_at"))
    lines.push(
      "Use look_at for delegated media extraction with a goal and a local file_path, file_paths, image_data or image_data_list. This routes to Multimodal-Looker. For a PDF, enable the DSH office skill and use it only if document_render is available.",
    );
  if (names.includes("read_image"))
    lines.push(
      "Use the native read_image tool for images." +
        (names.includes("subagent")
          ? " For delegated visual analysis, use multimodal-looker with the file path and analysis goal."
          : ""),
    );
  if (names.includes("pwsh") && names.includes("job_output"))
    lines.push(
      "Use DSH pwsh with run_in_background for long commands, then job_output, job_list or job_kill to inspect or stop your own jobs.",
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
