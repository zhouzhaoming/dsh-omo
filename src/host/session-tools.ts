import { defineTool } from "@deepseek-ai/dsh-tools";
import {
  readSessions,
  type Args,
  type Header,
  type SessionReader,
} from "./session-query";
export function sessionTool(
  name: string,
  service: SessionReader,
  owner: Header,
) {
  const byId = name === "session_info" || name === "session_read";
  return defineTool({
    name,
    host: "independent",
    description:
      "Query native DSH session history in this workspace. " +
      (
        {
          session_list:
            "List main sessions. For a history review pass by_activity=true with dates, including old sessions with new turns. Follow next_after_id until null even on empty pages. Only this workspace. Use session_read to verify outcomes.",
          session_info: "Get session status, turn counts and activity dates.",
          session_read:
            "Read user-facing messages. Use from_seq and to_seq to verify a specific indexed range. Optionally include todos and tool names.",
          session_search:
            "Search user-facing messages for a literal query, optionally within one session.",
        } as Record<string, string>
      )[name],
    parameters: {
      ...(name !== "session_list"
        ? {
            session_id: {
              type: "string" as const,
              ...(byId ? { required: true as const } : {}),
              description: "Native session id",
            },
          }
        : {}),
      ...(name === "session_search"
        ? {
            query: {
              type: "string" as const,
              required: true as const,
              description: "Literal text",
            },
            case_sensitive: { type: "boolean" as const },
          }
        : {}),
      from_date: {
        type: "string",
        description: "Inclusive ISO timestamp with timezone",
      },
      to_date: {
        type: "string",
        description: "Inclusive ISO timestamp with timezone",
      },
      ...(name === "session_list"
        ? {
            by_activity: {
              type: "boolean" as const,
              description:
                "Scan activity excluding this task. Defaults to legacy creation-date filtering.",
            },
            after_id: {
              type: "string" as const,
              description: "Activity page cursor, next_after_id",
            },
            project_path: { type: "string" as const },
          }
        : {}),
      ...(name === "session_read"
        ? {
            include_todos: { type: "boolean" as const },
            include_transcript: { type: "boolean" as const },
            from_end: { type: "boolean" as const },
            from_seq: {
              type: "integer" as const,
              description: "First event sequence, inclusive",
            },
            to_seq: {
              type: "integer" as const,
              description: "Last event sequence, inclusive",
            },
            offset: {
              type: "integer" as const,
              description: "Skip messages from the selected end.",
            },
          }
        : {}),
      limit: { type: "integer", description: "Maximum number of rows, 1–200." },
    },
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: value }],
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const value = await readSessions(
        service,
        owner,
        name,
        args as Args,
        exec.signal,
      );
      const body = JSON.stringify(value);
      return body.length > 48000
        ? JSON.stringify({ truncated: true, excerpt: body.slice(0, 48000) })
        : body;
    },
  });
}
