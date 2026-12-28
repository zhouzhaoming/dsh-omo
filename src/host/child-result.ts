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
// One user request owns this state. A role and its aliases share a route.
// Only a native transport failure after actual retries, before the first
// answer, can suppress a fresh dispatch. Never cancel an in-flight task.
export class ChildTransport {
  private running = new Map<string, { key: string; retries: Set<number> }>();
  private exhausted = new Set<string>();

  route(
    parent: string,
    role: string,
    category: string | undefined,
    model?: { provider: string; model: string; reasoningEffort?: unknown },
  ) {
    if (!model?.provider || !model.model) return;
    const key = JSON.stringify([
      parent, role, category, model.provider, model.model, model.reasoningEffort,
    ]);
    if (this.exhausted.has(key))
      throw Error(
        "该子代理的模型线路在多次重试后仍未返回首条回复。本次请求不重复启动同一路线。请使用已有证据，说明缺口，不得宣称该子代理已完成。",
      );
    return key;
  }

  start(id: string, key?: string) {
    if (key) this.running.set(id, { key, retries: new Set() });
  }

  forget(id: string) {
    this.running.delete(id);
  }

  observe(id: string, event: { type: string; seq: number; data: any }) {
    const run = this.running.get(id);
    if (!run) return;
    if (event.type === "llm/retry" && event.data.failure?.code === "TRANSPORT")
      run.retries.add(event.seq);
    if (event.type === "assistant/message") {
      this.exhausted.delete(run.key);
      this.forget(id);
    }
    if (event.type === "turn/end") {
      const reason = event.data.reason;
      if (
        reason?.kind === "error" &&
        reason.error?.code === "TRANSPORT" &&
        run.retries.size >= 2
      )
        this.exhausted.add(run.key);
      this.forget(id);
    }
  }
}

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
  /所有|全部|本次|本轮|候选|资料|信息|证据|调研|取证|分析|调查|检索|搜索|工作|任务|数据|收集|核查|核对|复核|校验|查验|查阅|均|已经|都|完成|完毕|结束|齐全|准备就绪|好|了|我|将|会|接下来|这就|马上|正在|现在|准备|即将|稍后|请稍等|后|直接|开始|向|给出|给到|给|把|并|再|汇总|整理|发送|发回|提交|报告|反馈|发给|返回|输出|汇报|回传|交付|递交|提供|已|最终|详细|完整|结构化|结果|结论|内容|发现|材料|主代理|主智能体|主模型|父代理|负责人|lead|parent|如下|的|进行|[，,。.：:！!…\s]/giu;
const englishPromise =
  /^(?:(?:all )?(?:research|analysis|investigation|search) (?:is )?(?:done|complete[d]?)[.!,: ]+)?(?:i(?:'ll| will| am)|let me|now|preparing to|ready to)\s+(?:now )?(?:send|return|prepare|summari[sz]e|report|submit|compile|provide|share)\b(?:\s+(?:my|the|a|final|structured|detailed|report|results?|findings?|summary|back|to|lead|parent|agent|now|and|send|them|it))*[.!:…]*$/i;
// Only standalone acknowledgements. A postscript with new evidence, a correction,
// or a failure must supersede the previous answer.
function acknowledgement(text: string) {
  return (
    text.length <= 320 &&
    !/修正|更正|纠正|撤回|变更|更新为|改为|失败|错误|冲突|有误|遗漏了|新增|不一致|差异|未完成|未读取|尚未|待核实|未并入|不能|不再|error|fail|instead|correction/i.test(
      text,
    ) &&
    (/^后台(?:任务|作业)(?:（[^）\n]+）)?已(?:在(?:我的)?(?:最终)?(?:摘要|报告|答复)之前)?(?:结束|完成)(?:并读取)?[，。](?:(?:其)?结果(?:（[^）\n]+）)?已(?:并入|纳入|包含在|计入)(?:上述|此前|之前的|最终|汇总)?(?:清单|结果|答复|回答|摘要|报告)(?:中)?。?)?(?:[^，。\n]{1,95}，)?与(?:前述|此前|原|最终)?(?:结论|结果|摘要)一致(?:，无遗漏项)?[。！]?(?:无待处理任务。)?$/u.test(
      text,
    ) ||
      /^后台(?:任务|作业)已(?:成功)?(?:完成|结束)[，。 ]*(?:其)?结果已(?:纳入|包含在|计入|并入)(?:上述|之前的|原|最终|汇总)?(?:回复|报告|摘要|清单|回答)(?:中)?[。！]?$/.test(
        text,
      ) ||
      /^(?:the )?background (?:task|job) (?:has )?(?:finished|completed)[,. ]+(?:its )?(?:results? )?(?:already )?included in (?:the |my )?(?:final )?(?:answer|report|summary)\.?$/i.test(
        text,
      ))
  );
}

// Some agents stop immediately before returning the promised report. Match
// only status-only statements, never strip an evidence-bearing prefix.
function emptyPromise(text: string) {
  if (text.length > 240) return false;
  const ready =
    /^(?:数据|资料|文档|信息|取证|提取|核对)(?:均|已经|已|均已)?(?:读取|提取|收集|整理|核查)?(?:完整|完毕|完成|齐全|就绪)[。，,！\s]+/;
  const isolation =
    /^[一二两三四五六七八九十\d]+(?:个|份)文件均(?:已)?只读(?:解析|读取|检查)[，,](?:未触碰|未访问|未读取|未改动)[\w/、,， -]{1,90}[。！\s]+/;
  if (!ready.test(text)) return false;
  const rest = text.replace(ready, "").replace(isolation, "").trim();
  return /^(?:正在|准备|即将|稍后|现在|随后|将|我会)?(?:将|把)?(?:结果|取证结果|结论|材料|证据)(?:如下)?(?:并|马上|即将|将)?(?:发回|发给|发送给|返回给|提交给|报告给|交给|汇报给)(?:主代理|父代理|负责人|主智能体|lead|parent)(?:，(?:随后|稍后)(?:报告|汇报))?[。!！：:\s]*$/i.test(
    rest,
  );
}

export function quality(reason: string, blocks: unknown): Quality {
  if (reason !== "completed") return "failed";
  const text = formalText(blocks).trim();
  if (!text) return "missing";
  if (
    acknowledgement(text) ||
    emptyPromise(text) ||
    /^(?:我?已(?:经)?(?:掌握(?:全部|所有)?(?:所需)?(?:数据|材料|信息)|(?:完整)?(?:读取|检查|核对|分析)(?:完|了)?(?:全部|所有)?\s*\d+\s*(?:个|份)?(?:文件|文档|来源|记录))[，。 ]*)?(?:我)?(?:正在|准备|马上|即将)(?:整理(?:结果)?并)?(?:将|把)?(?:其|结果|清单|报告|整理结果)(?:发送|发|提交|汇报|交付)给(?:负责人|主代理|主智能体|lead)[。.:：！!\s]*$/i.test(
      text,
    )
  )
    return "missing";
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
type ChildEvent = {
  seq: number;
  type: string;
  data: {
    message?: { content?: { type: string }[] };
    source?: { kind?: string };
    content?: unknown;
  };
};

// One object per activation, not per persistent session. Only a successful
// job notice with no embedded output can bridge two final assistant messages.
export class ReportBuffer {
  private seq = -1;
  private candidate?: string;
  private notified = false;
  private closing?: string;
  record(e: ChildEvent) {
    if (!Number.isSafeInteger(e.seq) || e.seq <= this.seq) return;
    this.seq = e.seq;
    if (
      e.type === "user/message" &&
      e.data.source?.kind === "tool-jobs" &&
      /^background job [^\n]{1,1024} finished \[status: completed, exit code: 0\]\. Read its output with job_output\.$/.test(
        formalText(e.data.content).trim(),
      )
    ) {
      this.notified = true;
      return;
    }
    if (e.type === "assistant/message") {
      const content = e.data.message?.content ?? [];
      const text = formalText(content).trim();
      const pure = content.every(
        (b) => b.type === "text" || b.type === "reasoning",
      );
      if (pure && this.notified && acknowledgement(text)) {
        this.closing = text;
        return;
      }
      this.candidate =
        pure &&
        text.length <= 48000 &&
        quality("completed", text) === "delivered"
          ? text
          : undefined;
    } else if (
      ["tool/call", "tool/result", "user/message", "turn/start"].includes(
        e.type,
      )
    )
      this.candidate = undefined;
    else return;
    this.notified = false;
    this.closing = undefined;
  }
  lookup(last: unknown) {
    if (this.closing && this.closing === formalText(last).trim())
      return this.candidate;
  }
}
export const recoveryPrompt =
  "Your prior read-only response was empty or only promised a report. Return verified findings NOW as final text using existing evidence only. Include locations or URLs, precise versions and gaps. A supported zero-match or a blocker is valid. Do not call tools, edit, delegate, or promise to send later.";

// Preserve the result envelope for DSH's tool presentation. Do not forward
// model-private blocks, vendor metadata or duplicate raw tool transcripts.
export function publicResult(
  result: NativeResult,
  sent = false,
  denied = false,
  handoff?: object,
  counts?: readonly { pattern: string; note: string | null }[],
) {
  const text = formalText(result.output);
  const status = quality(result.stopReason, text);
  return JSON.stringify({
    stopReason: result.stopReason,
    ...(handoff ? { handoff } : {}),
    ...(handoff && counts?.length ? { nativeCounts: counts } : {}),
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
    return "Own this file end-to-end. Read only relevant source sections, reconcile conflicts, save once, check the final revision and key claims. Cite each material finding with its actual source URL, version or file location where available. Label unverified claims and omissions. Return path, sources, checks and gaps only. Never send both a duplicate message and a full report. Do not silently upload files or diagrams to conversion services.";
  if (!canRecover(role)) return "";
  return [
    "Deliver findings in the final answer itself, never just promise to send them to lead. DSH forwards it automatically. No agent lookup or separate message is needed for delivery. Prefer a compact evidence summary (about 500–1000 characters unless more is required). For separable findings use one ## heading per self-contained item, keeping exact numbers with units and scope, dates, source URLs or file/section locations, conflicts, limits and explicit no-match scope together. No raw logs, tool transcripts or duplicate messages.",
    role === "explore" &&
      "Use a supplied file path directly. If a directory name is uncertain, list the specified parent once. A business label might differ from the actual folder name. Avoid broad workspace searches, unrelated sources, or redownloading material. Read your scope only. Cite basenames next to their symbols for a call chain.",
    role === "librarian" &&
      "Stop when primary evidence covers your assigned question. Reuse fetched pages. A failed mirror does not invalidate an authoritative source. If independent sources keep failing without new evidence, return the verified subset, URLs and precise gaps. Do not widen the assignment or bypass a denial.",
  ]
    .filter(Boolean)
    .join("\n");
}
