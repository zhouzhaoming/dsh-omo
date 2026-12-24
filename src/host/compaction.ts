import { COMPACTION_CONTEXT_PROMPT, TaskHistory } from "@dsh-omo/upstream";
import type { GenerateOptions, StreamChunk } from "@deepseek-ai/dsh-llm";
import type { ModelSelection } from "../config.ts";
// Same declaration as the optional dsh-compaction-basic/src/types.ts plugin.
declare module "@deepseek-ai/dsh-llm/types" {
  interface LlmRequestPurposeMap {
    compaction: true;
  }
}

export interface SummaryChild {
  id: string;
  role: string;
  category?: string;
  label?: string;
  running: boolean;
}

// Project the native direct-child catalog into OmO's bounded formatter for
// this request only. Never copy a child's transcript into its parent's prompt.
export function summaryPrompt(
  parent: string,
  children: SummaryChild[],
  settled: Map<string, string>,
) {
  const history = new TaskHistory();
  for (const child of children) {
    history.record(parent, {
      id: child.id,
      sessionID: child.id,
      agent: child.role,
      category: child.category,
      description: child.label ?? "",
      status: child.running ? "running" : (settled.get(child.id) ?? "inactive"),
    });
  }
  const recent = history.formatForCompaction(parent);
  return (
    COMPACTION_CONTEXT_PROMPT +
    (recent ? "\n### Active/Recent Delegated Sessions\n" + recent + "\n" : "")
  );
}
interface SummaryOptions {
  model?: ModelSelection;
  validate: (selection: ModelSelection) => Promise<void>;
  current: () => boolean;
  context?: () => string;
  warn: (message: string) => void;
}
// DSH's basic summarizer creates a fresh, mutable GenerateOptions whose
// final instruction is frozen. Preserve it and the original checkpoint
// envelope. Only this auxiliary call can receive the alternative route.
export async function* compact(
  request: GenerateOptions<string>,
  next: () => AsyncIterable<StreamChunk>,
  options: SummaryOptions,
): AsyncGenerator<StreamChunk> {
  let model = options.model;
  request.signal?.throwIfAborted();
  if (model) {
    try {
      await options.validate(model);
    } catch {
      request.signal?.throwIfAborted();
      model = undefined;
      options.warn("OMO 摘要模型或等级不可用，本次沿用 DSH 摘要设置。");
    }
  }
  request.signal?.throwIfAborted();
  if (options.current()) {
    if (model) {
      request.model = model.model;
      request.provider = model.provider;
      request.reasoningEffort =
        model.reasoningEffort as GenerateOptions["reasoningEffort"];
    }
    const last = request.messages.at(-1);
    if (options.context && last?.role === "user") {
      const text = options.context();
      if (
        text &&
        !last.content.some(
          (b) =>
            b.type === "text" && b.text.includes(COMPACTION_CONTEXT_PROMPT),
        )
      ) {
        request.messages = [
          ...request.messages.slice(0, -1),
          { ...last, content: [...last.content, { type: "text", text }] },
        ];
      }
    }
  }
  yield* next();
}
