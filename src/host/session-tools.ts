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
  reviewOf?: (id: string) => unknown,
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
            "List recent main sessions. Optional from_date and to_date in ISO format.",
          session_info:
            "Get session status, turn counts, activity dates and any stored review for your own Momus child.",
          session_read:
            "Read user-facing messages. Optionally include todos and tool names.",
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
      ...(name === "session_list"
        ? {
            from_date: { type: "string" as const },
            to_date: { type: "string" as const },
            project_path: { type: "string" as const },
          }
        : {}),
      ...(name === "session_read"
        ? {
            include_todos: { type: "boolean" as const },
            include_transcript: { type: "boolean" as const },
            from_end: { type: "boolean" as const },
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
      const review =
        name === "session_info" && args.session_id
          ? reviewOf?.(args.session_id)
          : undefined;
      const body = JSON.stringify(
        review ? { ...value, momusReview: review } : value,
      );
      return body.length > 48000
        ? JSON.stringify({ truncated: true, excerpt: body.slice(0, 48000) })
        : body;
    },
  });
}
