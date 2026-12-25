// Only native run metadata identifies the sender. A child's prose is data.
export type Quality =
  | "delivered"
  | "partial"
  | "missing"
  | "blocked"
  | "failed";
export type NativeResult = {
  stopReason: string;
  output?: unknown;
  reason?: unknown;
};
export function formalText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  if ("content" in value) return formalText(value.content);
  if (!Array.isArray(value)) return "";
  return value
    .filter((b) => b?.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("\n");
}

// Restrict these to entire status messages. "No matches", versions, paths,
// refutations and other short but useful answers must survive.
const progressWords =
  /所有|全部|本次|本轮|候选|资料|信息|证据|调研|取证|分析|调查|检索|搜索|工作|任务|数据|收集|核查|核对|均|已经|都|完成|完毕|结束|齐全|准备就绪|好|了|我|将|会|接下来|这就|马上|正在|现在|准备|即将|稍后|请稍等|后|直接|开始|向|给出|给到|给|把|并|再|汇总|整理|发送|发回|提交|报告|反馈|发给|返回|输出|汇报|回传|交付|递交|提供|已|最终|详细|完整|结构化|结果|结论|内容|发现|材料|主代理|主智能体|主模型|父代理|负责人|lead|parent|如下|的|进行|[，,。.：:！!…\s]/giu;
const englishPromise =
  /^(?:(?:all )?(?:research|analysis|investigation|search) (?:is )?(?:done|complete[d]?)[.!,: ]+)?(?:i(?:'ll| will| am)|let me|now|preparing to|ready to)\s+(?:now )?(?:send|return|prepare|summari[sz]e|report|submit|compile|provide|share)\b(?:\s+(?:my|the|a|final|structured|detailed|report|results?|findings?|summary|back|to|lead|parent|agent|now|and|send|them|it))*[.!:…]*$/i;
export function quality(reason: string, blocks: unknown): Quality {
  if (reason !== "completed") return "failed";
  const text = formalText(blocks).trim();
  if (!text) return "missing";
  if (
    /^(?:受阻|被拒绝|拒绝执行|访问被拒绝|操作被拒绝|无法(?:读取|访问|执行|完成)|权限不足|blocked\b|access denied|i (?:cannot|can't|refuse)\b)/i.test(
      text,
    )
  )
    return "blocked";
  if (
    /^(?:部分完成|未完全完成|partial(?:ly)?\b)|(?:^|\n)(?:证据缺口|未完成项|missing evidence)[:：]\s*(?!无|none)\S/i.test(
      text,
    )
  )
    return "partial";
  if (
    text.length >= 4 &&
    text.length <= 200 &&
    ((/(?:提交|发给|发送|发回|回传|返回|汇报|汇总|输出|交付|递交|准备|如下|报告[：:])/.test(
      text,
    ) &&
      !text.replace(progressWords, "")) ||
      englishPromise.test(text))
  )
    return "missing";
  return "delivered";
}

export function canRecover(role: string) {
  return [
    "explore",
    "librarian",
    "oracle",
    "metis",
    "momus",
    "multimodal-looker",
  ].includes(role);
}
export const recoveryPrompt =
  "Your prior read-only response was empty or only promised a report. Return verified findings NOW as final text using existing evidence only. Include locations or URLs, precise versions and gaps. A supported zero-match or a blocker is valid. Do not call tools, edit, delegate, or promise to send later.";

// Preserve the result envelope for DSH's tool presentation. Do not forward
// model-private blocks, vendor metadata or duplicate raw tool transcripts.
export function publicResult(
  result: NativeResult,
  sent = false,
  denied = false,
) {
  const text = formalText(result.output);
  const status = quality(result.stopReason, text);
  return JSON.stringify({
    stopReason: result.stopReason,
    output:
      typeof result.output === "string"
        ? text
        : text
          ? [{ type: "text", text }]
          : [],
    ...(typeof result.reason === "string" && result.stopReason !== "completed"
      ? { reason: result.reason }
      : {}),
    ...(status === "missing" && (sent || denied)
      ? { delivery: sent ? "sent" : "blocked" }
      : {}),
  });
}
export function resultQuality(value: NativeResult & { delivery?: string }) {
  if (value.stopReason === "completed") {
    if (value.delivery === "sent") return "delivered";
    if (value.delivery === "blocked") return "blocked";
  }
  return quality(value.stopReason, value.output);
}
export function childGuide(role: string, category?: string) {
  if (category === "writing")
    return "Own this file end-to-end. Read only relevant source sections, reconcile conflicts, save once, check the final revision and key claims. Return path, sources, checks and gaps only. Never send both a duplicate message and a full report. Do not silently upload files or diagrams to conversion services.";
  if (!canRecover(role)) return "";
  return "Deliver findings in the final answer itself, never just promise to send them to lead. Prefer a compact evidence summary (about 500–1000 characters unless more is required). Keep exact numbers, dates, source URLs or file/section locations, conflicts, limits and explicit no-match scope. No raw logs, tool transcripts or duplicate messages.";
}
