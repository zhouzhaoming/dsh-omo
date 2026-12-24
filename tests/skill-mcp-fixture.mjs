// A local, credential-free stdio server. Only the isolated DSH MCP manager starts it.
import { createInterface } from "node:readline";
import { appendFileSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const [, , log, key] = process.argv;
const root = dirname(resolve(log));
assert.equal(dirname(root), resolve(tmpdir()));
assert.match(basename(root), /^dsh-omo-qa-skillmcp-[a-f0-9]{8}$/);
assert.equal(basename(log), "operations.jsonl");
const names = ["query-docs", "prompt-lookup", "lookup.version", "modify"];
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id == null) continue;
  if (method === "initialize" && ["TOOL", "PROMPT", "NOMATCH"].includes(key))
    await new Promise((r) => setTimeout(r, 600));
  let result;
  if (method === "initialize")
    result = {
      protocolVersion: params.protocolVersion,
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: "qa", version: "1.0" },
    };
  if (method === "tools/list")
    result = {
      tools: names.map((name) => ({
        name,
        description: "Test " + name,
        inputSchema:
          name === "prompt-lookup"
            ? {
                type: "object",
                properties: {
                  name: { type: "string" },
                  arguments: { type: "object" },
                },
                required: ["name", "arguments"],
              }
            : {
                type: "object",
                properties: { query: { type: "string" } },
                required: ["query"],
              },
        annotations: { readOnlyHint: name !== "modify" },
      })),
    };
  if (method === "tools/call" || method === "resources/read") {
    appendFileSync(
      log,
      JSON.stringify({
        key,
        method,
        name: params.name,
        uri: params.uri,
        args: params.arguments,
      }) + "\n",
    );
    if (method === "resources/read")
      result = {
        contents: [
          {
            uri: params.uri,
            mimeType: "text/plain",
            text: "QA_MCP_RESOURCE_OK",
          },
          {
            uri: params.uri,
            mimeType: "application/octet-stream",
            blob: "YmluYXJ5LXByaXZhdGU=",
          },
        ],
      };
    else if (names.includes(params.name)) {
      const failure = key === "ERROR";
      result = {
        content: [
          {
            type: "text",
            text: failure ? "QA_MCP_FAIL" : "QA_MCP_TOOL_OK " + params.name,
          },
        ],
        ...(!failure
          ? { structuredContent: { item: "QA_SECOND_LINE", ok: true } }
          : {}),
        isError: failure,
      };
    }
  }
  if (method === "ping") result = {};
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
