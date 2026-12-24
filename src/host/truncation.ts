import type { freezeMessage, ToolResultMessage } from "@deepseek-ai/dsh-llm";
import {
  TRUNCATE_CONFIG,
  calculateTargetBytesToRemove,
  parseAnthropicTokenLimitError,
} from "@dsh-omo/upstream";
import { replaceOutput, type Meter, type PrunableSession } from "./pruning.ts";

type Blocks = ToolResultMessage["content"];
interface Pruner {
  pruneContent(blocks: Blocks): Blocks | null;
  measureContent(blocks: Blocks): number;
}

export function truncationTarget(message: unknown) {
  if (typeof message !== "string" || !message || message.length > 8192) return;
  // OpenAI-compatible DSH adapters may carry the limit before the actual
  // prompt length. Do not confuse HTTP codes or requested output with input.
  const pair =
    /maximum context length is (\d+) tokens?\.?\s*However, your messages resulted in (\d+) tokens?/i.exec(
      message,
    );
  const parsed = pair
    ? { maxTokens: Number(pair[1]), currentTokens: Number(pair[2]) }
    : parseAnthropicTokenLimitError(message);
  if (
    !parsed ||
    !Number.isSafeInteger(parsed.maxTokens) ||
    !Number.isSafeInteger(parsed.currentTokens) ||
    parsed.maxTokens <= 0 ||
    parsed.currentTokens <= parsed.maxTokens
  )
    return;
  const { targetTokenRatio, charsPerToken } = TRUNCATE_CONFIG;
  const { targetBytesToRemove } = calculateTargetBytesToRemove(
    parsed.currentTokens,
    parsed.maxTokens,
    targetTokenRatio,
    charsPerToken,
  );
  return Number.isSafeInteger(targetBytesToRemove)
    ? targetBytesToRemove
    : undefined;
}

// Use the pinned target and ordering; DSH decides which tool results are
// eligible and how much head/tail to preserve. Count actual savings.
export function pruneLargest(
  session: PrunableSession,
  meter: Meter,
  pruner: Pruner,
  freeze: typeof freezeMessage,
  target: number,
  prior = 0,
) {
  let count = 0,
    saved = 0;
  const remaining = TRUNCATE_CONFIG.maxTruncateAttempts - prior;
  if (remaining <= 0 || target <= 0) return { count, saved, sufficient: false };
  const candidates: {
    seq: number;
    message: ToolResultMessage;
    size: number;
  }[] = [];
  for (const seq of session.surface.nodes) {
    const event = session.eventAt(seq);
    if (event?.type !== "tool/result" || event.data.message.isError) continue;
    const message = session.deriveEventMessage(event);
    const size = pruner.measureContent(message.content);
    if (size < TRUNCATE_CONFIG.minOutputSizeToTruncate) continue;
    candidates.push({ seq, message, size });
  }
  candidates.sort((a, b) => b.size - a.size);
  for (const { seq, message, size } of candidates) {
    const content = pruner.pruneContent(message.content);
    if (!content) continue;
    const delta = size - pruner.measureContent(content);
    if (
      delta <= 0 ||
      !replaceOutput(session, meter, freeze, seq, message, content)
    )
      continue;
    saved += delta;
    count++;
    if (saved >= target || count >= remaining) break;
  }
  return { count, saved, sufficient: saved >= target };
}
