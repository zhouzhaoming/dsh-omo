import { createHash } from "node:crypto";
import type { RequestMessage } from "@deepseek-ai/dsh-llm";
import type { Efficiency } from "./efficiency.ts";
import { replaceOutput, type PrunableSession, type Meter } from "./pruning.ts";

// Group complete, identical native diagnostics only. Preserve stdout, different
// positions/objects and incomplete tails verbatim, including other errors.
const constrained =
  /^(?:CannotCreateTypeConstrainedLanguage|MethodInvocationNotSupportedInConstrainedLanguage|ConversionSupportedOnlyToCoreTypes)$/;
const stderr = /(?:^|\r?\n)\[stderr\]\r?\n/;
export function foldShell(body: string) {
  const marker = stderr.exec(body);
  if (!marker || body.length < 1600 || body.length > 2_000_000) return body;
  let cursor = marker.index + marker[0].length;
  const chunks = [body.slice(0, cursor)];
  const groups = new Map<string, { index: number; repeats: number }>();
  for (const m of body.matchAll(
    /^[ \t]*\+ FullyQualifiedErrorId\s*:\s*([A-Za-z0-9_]+)[^\r\n]*\r?\n/gm,
  )) {
    if (m.index < cursor) continue;
    const end = m.index + m[0].length;
    const block = body.slice(cursor, end);
    cursor = end;
    const key =
      constrained.test(m[1]) && block.includes("CategoryInfo")
        ? block.trim()
        : "";
    const group = key && groups.get(key);
    if (group) {
      group.repeats++;
      continue;
    }
    chunks.push(block);
    if (key) groups.set(key, { index: chunks.length - 1, repeats: 0 });
  }
  for (const { index, repeats } of groups.values()) {
    if (repeats)
      chunks[index] +=
        "[OMO · 相同诊断另重复 " + repeats + " 次，原始记录见工具详情]\n";
  }
  chunks.push(body.slice(cursor));
  const folded = chunks.join("");
  return folded.length < body.length ? folded : body;
}

// A literal JSON key only. Never interpret an agent-provided regex here.
// Keep every file, line number and occurrence. A repeat asks for full lines.
export function focusJson(body: string, pattern: string) {
  if (body.length < 6000 || body.length > 1_000_000) return body;
  const key = /^"[\w.-]{1,60}"(?=:|$)/.exec(pattern)?.[0];
  if (!key) return body;
  const next = body.replace(
    /^Line \d+: [ \t]*[{[][^\r\n]{1400,}$/gm,
    (line) => {
      const at = line.indexOf(key);
      if (at < 0 || line.indexOf(key, at + key.length) >= 0) return line;
      const start = Math.max(0, at - 140),
        end = Math.min(line.length, at + 460);
      return (
        (start ? line.slice(0, line.indexOf(":") + 1) + " …" : "") +
        line.slice(start, end) +
        (end < line.length ? "…" : "")
      );
    },
  );
  return next.length < body.length - 200
    ? next +
        "\n[OMO · JSON excerpts around " +
        key +
        " only. Repeat the same grep for full lines or read the referenced range.]"
    : body;
}

type Event = {
  type: string;
  seq: number;
  data: {
    name?: string;
    callId?: string;
    arguments?: unknown;
    message?: {
      id?: string;
      toolCallId?: string;
      isError?: boolean;
      content?: { type: string; text?: string }[];
    };
  };
};
function fingerprint(name: string, args: Record<string, unknown>) {
  const key =
    name === "pwsh"
      ? args.command
      : name === "grep"
        ? [args.pattern, args.path, args.include]
        : args.pattern;
  return createHash("sha256")
    .update(JSON.stringify([name, key, args.path]))
    .digest("hex");
}
function argumentsOf(raw: unknown): Record<string, unknown> {
  try {
    const obj = typeof raw === "string" ? JSON.parse(raw) : raw;
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export class Diagnostics {
  private events = new Map<string, number>();
  private calls = new Map<
    string,
    { name: string; key: string; pattern: string }
  >();
  private previews = new Map<
    string,
    { hash: string; text: string; seq: number }
  >();
  private failures = new Map<string, number>();
  private requested = new Set<string>();
  private enabled = new Set<string>();
  begin(id: string, analysis: boolean) {
    if (analysis) this.enabled.add(id);
    else this.enabled.delete(id);
    for (const key of this.failures.keys())
      if (key.startsWith(id + "/")) this.failures.delete(key);
  }
  blocked(id: string, name: string, args: Record<string, unknown>) {
    if (!this.enabled.has(id) || !["pwsh", "glob", "grep"].includes(name))
      return;
    const key = id + "/" + fingerprint(name, args);
    if ((this.failures.get(key) ?? 0) >= 2)
      return "该只读查询已连续两次因相同能力限制或超时未取得数据。缩小范围，改用获准的原生工具，或报告缺口。";
  }
  observe(id: string, event: Event, metrics: Efficiency, allow: boolean) {
    const { type, seq, data } = event;
    if (type !== "tool/result" && type !== "tool/call") return;
    if (!Number.isSafeInteger(seq) || (this.events.get(id) ?? -1) >= seq)
      return;
    this.events.set(id, seq);
    if (type === "tool/call") {
      if (
        data.callId &&
        data.name &&
        [
          "pwsh",
          "glob",
          "grep",
          "read",
          "session_read",
          "session_list",
          "session_search",
          "office",
          "read_image",
          "web_fetch",
          "web_search",
        ].includes(data.name)
      ) {
        const args = argumentsOf(data.arguments);
        this.calls.set(id + "/" + data.callId, {
          name: data.name,
          key: id + "/" + fingerprint(data.name, args),
          pattern: String(args.pattern ?? ""),
        });
      }
      return;
    }
    const m = data.message;
    if (!m) return;
    const call = id + "/" + m.toolCallId;
    const info = this.calls.get(call);
    this.calls.delete(call);
    const content = m.content ?? [];
    const length = content.reduce(
      (n, b) => n + (b.type === "text" ? (b.text?.length ?? 0) : 0),
      0,
    );
    const body =
      content.length === 1 && content[0].type === "text"
        ? (content[0].text ?? "")
        : "";
    const timeout = !!m.isError && /timed out|timeout|超时/i.test(body);
    let preview = body;
    let emptyError = false;
    if (
      info &&
      allow &&
      this.enabled.has(id) &&
      body &&
      m.id &&
      ["pwsh", "glob", "grep"].includes(info.name)
    ) {
      const { name, key, pattern } = info;
      const marker = name === "pwsh" && stderr.exec(body);
      emptyError =
        !!marker &&
        !body.slice(0, marker.index).trim() &&
        /FullyQualifiedErrorId\s*:\s*(?:MethodInvocationNotSupportedInConstrainedLanguage|ConversionSupportedOnlyToCoreTypes|CannotCreateTypeConstrainedLanguage)/.test(
          body,
        );
      if (emptyError || timeout)
        this.failures.set(key, (this.failures.get(key) ?? 0) + 1);
      else this.failures.delete(key);
      if (name === "pwsh") preview = foldShell(body);
      if (name === "grep" && !m.isError) {
        if (!this.requested.delete(key)) {
          preview = focusJson(body, pattern);
          if (preview !== body) this.requested.add(key);
        }
      }
      if (emptyError || timeout)
        preview +=
          "\n[OMO · " +
          (timeout
            ? "Tool timed out; narrow the path and date range."
            : "No stdout; restricted PowerShell. Prefer native tools or permitted cmdlets.") +
          " Do not repeat unchanged queries or bypass permissions.]";
      if (preview !== body && preview.length <= 64000) {
        if (this.previews.size >= 64)
          this.previews.delete(this.previews.keys().next().value!);
        this.previews.set(id + "/" + m.id, {
          hash: hash(body),
          text: preview,
          seq,
        });
      }
    }
    metrics.result(id, length, !!m.isError || emptyError, timeout);
    return !m.isError && !emptyError && info?.name;
  }
  // Use DSH's logged compaction channel. Requests themselves are frozen.
  flush(
    id: string,
    session: PrunableSession,
    meter: Meter,
    freeze: Parameters<typeof replaceOutput>[2],
    metrics: Efficiency,
  ) {
    if (!this.previews.size || !this.enabled.has(id)) return;
    const live = new Set(session.surface.nodes);
    for (const [key, entry] of this.previews) {
      if (!key.startsWith(id + "/")) continue;
      const seq = entry.seq;
      const event = live.has(seq) && session.eventAt(seq);
      if (event?.type === "tool/result") {
        const m = session.deriveEventMessage(event);
        const next = this.project(id, [m])[0];
        if (
          next !== m &&
          next.role === "tool" &&
          m.content[0]?.type === "text" &&
          replaceOutput(session, meter, freeze, seq, m, next.content)
        ) {
          metrics.shrink(id, m.content[0].text.length - entry.text.length);
        }
      }
      this.previews.delete(key);
    }
  }
  // Never mutate a stored event or cut a
  // previously pruned result, multimodal response or an unrelated tool call.
  project(id: string, messages: RequestMessage[]) {
    if (!this.previews.size || !this.enabled.has(id)) return messages;
    return messages.map((m) => {
      if (
        m.role !== "tool" ||
        m.content.length !== 1 ||
        m.content[0].type !== "text"
      )
        return m;
      const saved = this.previews.get(id + "/" + m.id);
      if (!saved || saved.hash !== hash(m.content[0].text)) return m;
      return { ...m, content: [{ type: "text" as const, text: saved.text }] };
    });
  }
}
