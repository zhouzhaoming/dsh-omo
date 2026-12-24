// Stand-in servers for exercising the real DSH MCP stdio client without API keys.
import { createInterface } from "node:readline";
const server = process.argv[2];
const registry = {
  websearch: ["web_search_exa"],
  context7: ["resolve-library-id", "query-docs"],
  grep_app: ["searchGitHub"],
  lsp: ["lsp_diagnostics", "lsp_goto_definition", "lsp_rename"],
};
const names = registry[server];
if (!names) throw Error("Unsupported fixture");
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id == null) continue;
  let result;
  if (method === "initialize") {
    result = {
      protocolVersion: params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: server, version: "1.0.0" },
    };
  } else if (method === "tools/list") {
    result = {
      tools: names.map((name) => ({
        name,
        description: "DSH integration verification " + name,
        inputSchema: {
          type: "object",
          properties: { query: { type: "string" } },
          required: ["query"],
        },
        annotations: { readOnlyHint: name !== "lsp_rename" },
      })),
    };
  } else if (method === "tools/call" && names.includes(params.name)) {
    const failed = ["error", "json-error", "rate"].includes(
      params.arguments.query,
    );
    const text =
      params.arguments.query === "rate"
        ? "HTTP 429 Too Many Requests"
        : params.arguments.query === "json-error"
          ? "Invalid JSON in tool arguments"
          : "OMO_MCP_" +
            (failed ? "ERROR" : "OK") +
            " " +
            server +
            " " +
            params.name;
    result = { content: [{ type: "text", text }], isError: failed };
  } else if (method === "ping") {
    result = {};
  }
  process.stdout.write(
    JSON.stringify({
      jsonrpc: "2.0",
      id,
      ...(result
        ? { result }
        : { error: { code: -32601, message: "Unknown method" } }),
    }) + "\n",
  );
}
