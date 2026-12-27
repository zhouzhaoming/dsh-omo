// OmO 47bb0e9d pruning-deduplication and DSH's tool-result-pruner protocol.
// Work on the current request surface only. Full data remains in the event log.
import type {
  freezeMessage as freeze,
  ToolResultMessage,
} from "@deepseek-ai/dsh-llm";
import type { PruningSettings } from "../config.ts";
import { reuseNotice } from "./reuse.ts";
export const defaultProtectedTools = [
  "subagent",
  "todo_write",
  "todo_read",
  "lsp_rename",
  "session_read",
  "session_write",
  "session_search",
];
const aliases: Record<string, string> = {
  task: "subagent",
  todowrite: "todo_write",
  todoread: "todo_read",
};
function toolName(name: string) {
  return Object.hasOwn(aliases, name) ? aliases[name] : name;
}

export function signature(name: string, encoded: string) {
  try {
    const ordered = JSON.stringify(JSON.parse(encoded), (_k, value) => {
      if (!value || typeof value !== "object" || Array.isArray(value))
        return value;
      return Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((k) => [k, value[k]]),
      );
    });
    return name + "::" + ordered;
  } catch {
    return undefined;
  }
}
interface Candidate {
  seq: number;
  step: number;
  name: string;
  key: string;
  reference?: boolean;
}
type Surface = {
  surface: { nodes: Iterable<number> };
  eventAt: (seq: number) => any;
};

export function duplicateResults(session: Surface, config: PruningSettings) {
  const keep = new Set(
    (config.protectedTools ?? defaultProtectedTools).map(toolName),
  );
  const calls = new Map<string, Omit<Candidate, "seq">>();
  const latest = new Map<string, Candidate>();
  const duplicates: Candidate[] = [];
  let step = 0;
  for (const seq of session.surface.nodes) {
    const event = session.eventAt(seq);
    if (event?.type === "assistant/message") {
      step++;
      for (const block of event.data.message.content) {
        if (block.type !== "tool-call" || keep.has(toolName(block.name)))
          continue;
        const key = signature(block.name, block.arguments);
        if (key !== undefined)
          calls.set(block.id, { step, name: block.name, key });
      }
    } else if (event?.type === "tool/result") {
      const msg = event.data.message;
      const call = calls.get(msg.toolCallId);
      calls.delete(msg.toolCallId);
      if (
        !call ||
        msg.isError ||
        event.surfaceOp?.op === "replace" ||
        !msg.content.length ||
        msg.content.some((b: any) => b.type !== "text") ||
        msg.content.every((b: any) => !b.text.trim())
      )
        continue;
      const previous = latest.get(call.key);
      // A short reuse receipt is not another copy. Only the receipt can be
      // shortened here, and only while the full body is still on the surface.
      if (msg.content.length === 1 && (msg.content[0].text === reuseNotice.result ||
          msg.content[0].text === reuseNotice.skill)) {
        if (previous) duplicates.push({ ...call, seq, reference: true });
        continue;
      }
      if (previous) duplicates.push(previous);
      latest.set(call.key, { ...call, seq });
    }
  }
  const protect =
    config.turnProtection && config.turnProtection.enabled !== false
      ? (config.turnProtection.turns ?? 3)
      : 0;
  return duplicates.filter((c) => step - c.step >= protect);
}
function duplicateMarker(
  tool: string,
  notification: PruningSettings["notification"],
  reference = false,
) {
  if (notification === "off") return "[…]";
  if (notification === "minimal") return "[Duplicate tool result pruned]";
  if (reference) return "[Duplicate tool result pruned: " + tool + ". Reuse the full result above.]";
  return (
    "[Duplicate tool result pruned: " +
    tool +
    ". The latest successful call with the same arguments is retained.]"
  );
}

export type PrunableSession = Surface & {
  append: (type: string, data: unknown, options?: unknown) => unknown;
  deriveEventMessage: (event: unknown) => ToolResultMessage;
};
export type Meter = { estimateMessage: (message: ToolResultMessage) => number };

// Match the DSH shadow-price protocol: append the price immediately before
// the replacement and leave both the original event and call identity intact.
export function replaceOutput(
  session: PrunableSession,
  meter: Meter,
  freezeMessage: typeof freeze,
  seq: number,
  original: ToolResultMessage,
  content: ToolResultMessage["content"],
) {
  const event = session.eventAt(seq);
  const message = freezeMessage<ToolResultMessage>({ ...original, content });
  const cost = meter.estimateMessage(original);
  if (cost <= meter.estimateMessage(message)) return false;
  session.append("compaction/prune", {
    shadowedRange: { start: seq, end: seq },
    shadowedSeqs: [seq],
    shadowedTokenCount: cost,
  });
  session.append(
    "tool/result",
    { ...event.data, message },
    {
      surfaceOp: { op: "replace", startSeq: seq, endSeq: seq },
      sourceEventSeqs: [seq],
    },
  );
  return true;
}
export function pruneDuplicates(
  session: PrunableSession,
  meter: Meter,
  config: PruningSettings,
  freezeMessage: typeof freeze,
) {
  let count = 0;
  for (const { seq, name, reference } of duplicateResults(session, config)) {
    const original = session.deriveEventMessage(session.eventAt(seq));
    const text = duplicateMarker(name, config.notification, reference);
    if (
      original.content.reduce(
        (n, b) => n + (b.type === "text" ? b.text.length : 0),
        0,
      ) <= text.length
    )
      continue;
    if (
      replaceOutput(session, meter, freezeMessage, seq, original, [
        { type: "text", text },
      ])
    )
      count++;
  }
  return count;
}
