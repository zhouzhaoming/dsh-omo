import { resolve } from "node:path";

export interface Header {
  id: string;
  cwd: string;
  origin?: string;
  parentSession?: string;
  createdAt: number;
}
interface Block {
  type: string;
  text?: string;
}
interface Event {
  seq: number;
  time: number;
  type: string;
  data: {
    name?: string;
    source?: { kind?: string };
    content?: Block[];
    message?: { content?: Block[] };
    todos?: unknown;
    reason?: { kind?: string };
  };
}
export interface SessionReader {
  listSessions(
    signal?: AbortSignal,
  ): Promise<Array<{ header: Header; live: boolean }>>;
  readSession(id: string): Promise<{ session: Header; events: Event[] }>;
}
export interface Args {
  session_id?: string;
  query?: string;
  limit?: number;
  include_todos?: boolean;
  include_transcript?: boolean;
  case_sensitive?: boolean;
  from_end?: boolean;
  from_date?: string;
  to_date?: string;
  project_path?: string;
}
export function transcript(events: Event[]) {
  return events.flatMap((event) => {
    const input =
      event.type === "user/message" && event.data.source?.kind === "user";
    const output = event.type === "assistant/message";
    if (!input && !output) return [];
    const parts = input ? event.data.content : event.data.message?.content;
    const text = parts
      ?.filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n")
      .trim();
    return text
      ? [
          {
            seq: event.seq,
            time: event.time,
            role: input ? "user" : "assistant",
            text,
          },
        ]
      : [];
  });
}
function date(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp)) throw Error("Expected ISO date.");
  return stamp;
}
function workspace(path: string) {
  const abs = resolve(path);
  return process.platform === "win32" ? abs.toLowerCase() : abs;
}
export async function readSessions(
  service: SessionReader,
  owner: Header,
  operation: string,
  args: Args,
  signal: AbortSignal,
) {
  const cwd = workspace(owner.cwd);
  if (
    args.project_path &&
    workspace(resolve(owner.cwd, args.project_path)) !== cwd
  )
    throw Error("仅支持当前 DSH 工作区。");
  const limit = Math.min(200, Math.max(1, args.limit ?? 50));
  const since = date(args.from_date, -Infinity),
    until = date(args.to_date, Infinity);
  const rows = (await service.listSessions(signal))
    .filter(
      ({ header: h }) =>
        h.cwd &&
        workspace(h.cwd) === cwd &&
        (!args.session_id || args.session_id === h.id) &&
        h.createdAt >= since &&
        h.createdAt <= until,
    )
    .sort((a, b) => b.header.createdAt - a.header.createdAt);
  if (args.session_id && !rows.length) throw Error("找不到该工作区的会话。");
  const summarize = (h: Header) => ({
    session_id: h.id,
    createdAt: h.createdAt,
    parent: h.parentSession,
    origin: h.origin,
  });
  if (operation === "session_list")
    return rows
      .filter((r) => !r.header.parentSession)
      .slice(0, limit)
      .map(({ header, live }) => ({ ...summarize(header), live }));
  const matches = [];
  const normalize = (s: string) => (args.case_sensitive ? s : s.toLowerCase());
  const needle = normalize(args.query?.trim() ?? "");
  if (operation === "session_search" && !needle)
    throw Error("搜索词不能为空。");
  for (const { header } of rows) {
    signal.throwIfAborted();
    const data = await service.readSession(header.id);
    if (data.session.id !== header.id || workspace(data.session.cwd) !== cwd)
      throw Error("DSH 会话归属已变化。");
    const messages = transcript(data.events);
    if (operation === "session_info")
      return {
        ...summarize(header),
        messages: messages.length,
        lastActivity: data.events.at(-1)?.time,
        lastTurn: data.events.findLast((e) => e.type === "turn/end")?.data
          .reason?.kind,
        hasTodos: data.events.some((e) => e.type === "todo/write"),
      };
    if (operation === "session_read")
      return {
        ...summarize(header),
        messages: args.from_end
          ? messages.slice(-limit)
          : messages.slice(0, limit),
        ...(args.include_todos
          ? {
              todos:
                data.events.findLast((e) => e.type === "todo/write")?.data
                  .todos ?? [],
            }
          : {}),
        ...(args.include_transcript
          ? {
              tools: data.events
                .filter((e) => e.type === "tool/call")
                .slice(-limit)
                .map((e) => ({ name: e.data.name, seq: e.seq })),
            }
          : {}),
      };
    for (const message of messages) {
      const at = normalize(message.text).indexOf(needle);
      if (at < 0) continue;
      matches.push({
        session_id: header.id,
        seq: message.seq,
        role: message.role,
        excerpt: message.text.slice(
          Math.max(0, at - 85),
          at + needle.length + 120,
        ),
      });
      if (matches.length >= limit) return matches;
    }
  }
  return matches;
}
