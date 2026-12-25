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
    title?: string;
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
  by_activity?: boolean;
  after_id?: string;
  offset?: number;
  from_seq?: number;
  to_seq?: number;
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
  if (since > until) throw Error("开始时间不能晚于结束时间。");
  const fromSeq = args.from_seq ?? 0;
  const toSeq = args.to_seq ?? Number.MAX_SAFE_INTEGER;
  if (
    !Number.isSafeInteger(fromSeq) ||
    !Number.isSafeInteger(toSeq) ||
    fromSeq < 0 ||
    toSeq < fromSeq
  )
    throw Error("事件序号范围无效。");
  const activity =
    operation === "session_list" &&
    (args.by_activity === true || !!args.after_id);
  const offset = Math.max(0, Math.trunc(args.offset ?? 0));
  const rows = (await service.listSessions(signal))
    .filter(
      ({ header: h }) =>
        h.cwd &&
        workspace(h.cwd) === cwd &&
        (!args.session_id || args.session_id === h.id) &&
        (operation !== "session_list" || activity || h.createdAt >= since) &&
        h.createdAt <= until,
    )
    .sort(
      (a, b) =>
        b.header.createdAt - a.header.createdAt ||
        a.header.id.localeCompare(b.header.id),
    );
  if (args.session_id && !rows.length) throw Error("找不到该工作区的会话。");
  const summarize = (h: Header) => ({
    session_id: h.id,
    createdAt: h.createdAt,
    parent: h.parentSession,
    origin: h.origin,
  });
  async function within(header: Header) {
    signal.throwIfAborted();
    const data = await service.readSession(header.id);
    signal.throwIfAborted();
    if (
      data.session.id !== header.id ||
      workspace(data.session.cwd) !== cwd ||
      data.session.parentSession !== header.parentSession
    )
      throw Error("DSH 会话归属已变化。");
    if (
      since === -Infinity &&
      until === Infinity &&
      args.from_seq === undefined &&
      args.to_seq === undefined
    )
      return data.events;
    return data.events.filter(
      (e) =>
        e.time >= since &&
        e.time <= until &&
        (args.from_seq === undefined || e.seq >= fromSeq) &&
        (args.to_seq === undefined || e.seq <= toSeq),
    );
  }
  if (activity) {
    // A header's creation date is not an activity index. Scan bounded pages,
    // never widening the workspace or exposing child conversations as tasks.
    const candidates = rows.filter(
      ({ header: h }) =>
        !h.parentSession && h.id !== owner.id && h.id !== owner.parentSession,
    );
    const first = args.after_id
      ? candidates.findIndex((x) => x.header.id === args.after_id) + 1
      : 0;
    if (args.after_id && !first)
      throw Error("分页位置失效，请重新查询当前工作区。");
    const page = candidates.slice(first, first + Math.min(limit, 100));
    const sessions = [];
    let scanned = 0;
    let size = 0;
    for (const { header, live } of page) {
      scanned++;
      const events = await within(header);
      const users = events.filter(
        (e) => e.type === "user/message" && e.data.source?.kind === "user",
      );
      const turns = events.filter((e) => e.type === "turn/end");
      if (!users.length && !turns.length) continue;
      const title = events.findLast((e) => e.type === "session/title")?.data
        .title;
      const outcomes = new Map<string, number>();
      for (const turn of turns) {
        const reason = turn.data.reason?.kind ?? "unknown";
        outcomes.set(reason, (outcomes.get(reason) ?? 0) + 1);
      }
      const item = {
        ...summarize(header),
        live,
        title: title?.slice(0, 96),
        userMessages: users.length,
        firstUserSeq: users[0]?.seq,
        firstUserAt: users[0]?.time,
        lastUserSeq: users.at(-1)?.seq,
        lastUserAt: users.at(-1)?.time,
        lastActivity: events.at(-1)?.time,
        turnsEnded: turns.length,
        outcomes: Object.fromEntries(outcomes),
        lastTurnSeq: turns.at(-1)?.seq,
        lastTurn: turns.at(-1)?.data.reason?.kind,
      };
      sessions.push(item);
      size += JSON.stringify(item).length + 1;
      // Keep the cursor readable within sessionTool's 48k transport limit.
      if (size >= 44000) break;
    }
    return {
      scope: "current workspace only",
      sessions,
      scanned,
      next_after_id:
        first + scanned < candidates.length
          ? page[scanned - 1].header.id
          : null,
    };
  }
  if (operation === "session_list")
    return rows
      .filter((r) => !r.header.parentSession)
      .slice(offset, offset + limit)
      .map(({ header, live }) => ({ ...summarize(header), live }));
  const matches = [];
  const normalize = (s: string) => (args.case_sensitive ? s : s.toLowerCase());
  const needle = normalize(args.query?.trim() ?? "");
  if (operation === "session_search" && !needle)
    throw Error("搜索词不能为空。");
  for (const { header } of rows) {
    signal.throwIfAborted();
    const events = await within(header);
    const messages = transcript(events);
    if (operation === "session_info")
      return {
        ...summarize(header),
        messages: messages.length,
        lastActivity: events.at(-1)?.time,
        lastTurn: events.findLast((e) => e.type === "turn/end")?.data.reason
          ?.kind,
        hasTodos: events.some((e) => e.type === "todo/write"),
      };
    if (operation === "session_read")
      return {
        ...summarize(header),
        messages: args.from_end
          ? messages.slice(
              Math.max(0, messages.length - offset - limit),
              Math.max(0, messages.length - offset),
            )
          : messages.slice(offset, offset + limit),
        ...(messages.length > offset + limit
          ? { next_offset: offset + limit }
          : {}),
        ...(args.include_todos
          ? {
              todos:
                events.findLast((e) => e.type === "todo/write")?.data.todos ??
                [],
            }
          : {}),
        ...(args.include_transcript
          ? {
              tools: events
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
