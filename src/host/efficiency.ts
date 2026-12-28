import type { Quality } from "./child-result.ts";

type Usage = {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
};
const totals = (): Usage => ({});
function format(t: Usage) {
  if (!Object.keys(t).length) return "未上报";
  return (
    "输入 " +
    (t.inputTokens ?? "未上报") +
    "，输出 " +
    (t.outputTokens ?? "未上报") +
    "，缓存读取 " +
    (t.cacheReadTokens ?? "未上报")
  );
}
function add(t: Usage, u: Usage) {
  for (const key of [
    "inputTokens",
    "outputTokens",
    "cacheReadTokens",
  ] as const) {
    const value = u[key];
    if (value !== undefined && Number.isFinite(value))
      t[key] = (t[key] ?? 0) + value;
  }
}
const lane = (number: number, role: string) => ({
  label:
    "#" +
    number +
    " " +
    (/^[a-z][a-z0-9-]{0,31}$/.test(role) ? role : "子代理"),
  since: 0,
  elapsed: 0,
  active: false,
  usage: totals(),
  again: totals(),
  runs: 0,
  retries: 0,
  restored: false,
  chars: 0,
  errors: 0,
  removed: 0,
  timedOut: 0,
  first: undefined as Quality | undefined,
});
type Lane = ReturnType<typeof lane>;

// Lifetime is the current DSH request. No prompt text, commands or paths in
// the statistics output. Replayed events must not count as new inference.
export class Efficiency {
  private started = Date.now();
  private stopped?: number;
  private first?: number;
  private waveEnded?: number;
  private handoff?: number;
  private firstSave?: number;
  private afterSave = totals();
  private userWaiting?: number;
  private userWaited = 0;
  private questions = 0;
  saved() {
    this.firstSave ??= Date.now();
  }
  userWait(start: boolean) {
    if (start) {
      if (!this.questions++) this.userWaiting = Date.now();
    } else if (
      this.questions &&
      !--this.questions &&
      this.userWaiting !== undefined
    ) {
      this.userWaited += Date.now() - this.userWaiting;
      this.userWaiting = undefined;
    }
  }
  private firstResult?: number;
  private modified?: number;
  private invalidated = 0;
  private blockers = new Set<string>();
  blocked(reason: string) {
    this.blockers.add(reason);
  }
  private high = 0;
  private usage = { parent: totals(), children: totals() };
  private seq = new Map<string, number>();
  private readings = new Map<string, Set<string>>();
  private final = new Map<string, Quality>();
  private repeats = 0;
  private tools = 0;
  private post = 0;
  private fixes = 0;
  private missing = 0;
  private reused = 0;
  private compacted = 0;
  private trimmed = 0;
  private lanes = new Map<string, Lane>();
  private retried = new Map<string, number>();
  private retries = 0;
  private emptyRetries = 0;
  private restores = 0;
  private removed = 0;
  private waited = 0;
  private reconciliations = 0;
  reconciled() {
    this.reconciliations++;
  }
  private waiting?: number;
  private calls = 0;
  waitingForChild(start: boolean) {
    if (start) {
      if (!this.calls++) this.waiting = Date.now();
    } else if (this.calls && !--this.calls && this.waiting !== undefined) {
      this.waited += Date.now() - this.waiting;
      this.waiting = undefined;
    }
  }
  start(count: number, id?: string, role = "", recovery = false) {
    this.stopped = undefined;
    this.first ??= Date.now();
    this.high = Math.max(this.high, count);
    if (!id) return;
    const l = this.lanes.get(id) ?? lane(this.lanes.size + 1, role);
    l.since = Date.now();
    l.active = true;
    l.runs++;
    if (recovery) this.fixes++;
    this.lanes.set(id, l);
  }
  restore(id: string) {
    this.restores++;
    const l = this.lanes.get(id);
    if (l) l.restored = true;
  }
  retry(id: string, seq: number, code?: string) {
    if (!Number.isFinite(seq) || (this.retried.get(id) ?? -1) >= seq) return;
    this.retried.set(id, seq);
    this.retries++;
    if (code === "EMPTY_RESPONSE") this.emptyRetries++;
    const l = this.lanes.get(id);
    if (l) l.retries++;
  }
  shrink(id: string, removed: number) {
    this.removed += removed;
    const l = this.lanes.get(id);
    if (l) l.removed += removed;
  }
  result(id: string, chars: number, error: boolean, timeout: boolean) {
    const l = this.lanes.get(id);
    if (l) {
      l.chars += chars;
      if (error) l.errors++;
      if (timeout) l.timedOut++;
    }
  }
  finish(id: string, status: Quality, running: number, writer: boolean) {
    if (!running) this.waveEnded ??= Date.now();
    if (status === "delivered" || status === "partial")
      this.firstResult ??= Date.now();
    if (writer) {
      this.handoff = Date.now();
      this.post = 0;
    }
    this.final.set(id, status);
    const l = this.lanes.get(id);
    if (l && l.active) {
      l.elapsed += Date.now() - l.since;
      l.active = false;
      l.first ??= status;
    }
    if (status === "missing") this.missing++;
  }
  reuse(skill: boolean, count: number) {
    if (skill) this.reused++;
    this.compacted += count;
  }
  filter(chars: number) {
    this.trimmed += chars;
  }
  message(id: string, seq: number, parent: boolean, usage?: Usage) {
    if (!usage || !Number.isFinite(seq) || (this.seq.get(id) ?? -1) >= seq)
      return;
    this.seq.set(id, seq);
    this.stopped = undefined;
    if (this.firstSave !== undefined) add(this.afterSave, usage);
    const t = parent ? this.usage.parent : this.usage.children;
    add(t, usage);
    const l = this.lanes.get(id);
    if (l) {
      add(l.usage, usage);
      if (l.runs > 1) add(l.again, usage);
    }
  }
  tool(name: string, args: Record<string, unknown>, ok: boolean) {
    this.tools++;
    if (this.handoff) this.post++;
    if (!ok) return;
    if (name === "read" && typeof args.file_path === "string") {
      const path = args.file_path;
      let known = this.readings.get(path);
      if (!known) this.readings.set(path, (known = new Set()));
      const range = JSON.stringify([args.offset, args.limit, args.pages]);
      if (known.has(range)) this.repeats++;
      known.add(range);
    }
  }
  invalidate(path?: string) {
    this.modified = Date.now();
    if (path && this.readings.has(path)) this.invalidated++;
    if (path) this.readings.delete(path);
    else this.readings.clear();
  }
  stop() {
    this.stopped ??= Date.now();
  }
  summary() {
    const now = this.stopped ?? Date.now();
    const seconds = (a?: number, b = now) =>
      a === undefined ? "—" : Math.max(0, (b - a) / 1000).toFixed(1) + " 秒";
    const delivered = [...this.final.values()].filter(
      (x) => x === "delivered",
    ).length;
    const lanes = [...this.lanes];
    const elapsed = (l: Lane) =>
      l.elapsed + (l.active ? Date.now() - l.since : 0);
    const slowest = lanes.reduce<Lane | undefined>(
      (prev, [, l]) => (!prev || elapsed(l) > elapsed(prev) ? l : prev),
      undefined,
    );
    const status = {
      delivered: "已交付",
      missing: "缺交",
      partial: "部分",
      failed: "失败或取消",
      blocked: "受阻",
    };
    return [
      "OMO · 最近一次请求（本机内存统计）",
      "总耗时 " +
        seconds(this.started) +
        "，首批子任务 " +
        seconds(this.first, this.waveEnded) +
        "，峰值并发 " +
        this.high,
      "首份子回报 " +
        (this.firstResult ? seconds(this.started, this.firstResult) : "—") +
        "，最近文件变更 " +
        (this.modified ? seconds(this.started, this.modified) : "—") +
        "，读取失效 " +
        this.invalidated +
        "，受阻 " +
        ([...this.blockers].join("、") || "无"),
      "主代理 Token · " + format(this.usage.parent),
      "子代理 Token · " + format(this.usage.children),
      "首次文件保存 " +
        (this.firstSave === undefined
          ? "—"
          : seconds(this.started, this.firstSave)) +
        "，作者终态 " +
        (this.handoff === undefined
          ? "—"
          : seconds(this.started, this.handoff)) +
        "，提问等待 " +
        seconds(
          0,
          this.userWaited +
            (this.userWaiting === undefined
              ? 0
              : Math.max(0, now - this.userWaiting)),
        ) +
        "，保存后 Token · " +
        format(this.afterSave),
      "有效回报 " +
        delivered +
        "/" +
        this.final.size +
        "，缺失 " +
        this.missing +
        " 次，自动补交 " +
        this.fixes +
        " 次",
      "工具调用 " +
        this.tools +
        "，相同范围复读 " +
        this.repeats +
        " 次，复用技能 " +
        this.reused +
        " 次",
      "压缩重复正文 " +
        this.compacted +
        " 字符，过滤推理块 " +
        this.trimmed +
        " 字符，交稿后 " +
        seconds(this.handoff) +
        "，后续工具 " +
        this.post +
        " 次",
      "首次交付 " +
        lanes.filter(([, l]) => l.first === "delivered").length +
        "/" +
        lanes.length +
        "，成果复用 " +
        this.restores +
        "，宿主重试 " +
        this.retries +
        "（空响应 " +
        this.emptyRetries +
        "），诊断压缩 " +
        this.removed +
        " 字符",
      "前台委派等待 " +
        seconds(
          0,
          this.waited +
            (this.waiting === undefined ? 0 : Math.max(0, now - this.waiting)),
        ) +
        (slowest ? "，最慢分支 " + slowest.label : "") +
        "，续接通知补核 " +
        this.reconciliations +
        " 次",
      ...lanes.map(
        ([id, l]) =>
          l.label +
          " · " +
          (l.active ? "运行中" : status[this.final.get(id)!]) +
          " · " +
          seconds(0, elapsed(l)) +
          " · " +
          format(l.usage) +
          " · 工具回报 " +
          l.chars +
          " 字符，压缩 " +
          l.removed +
          "，异常 " +
          l.errors +
          "，超时 " +
          l.timedOut +
          "，宿主重试 " +
          l.retries +
          (l.restored ? "，复用正文" : "") +
          (l.runs > 1
            ? "，续接 " +
              (l.runs - 1) +
              " 次（含在本行用量中）" +
              format(l.again)
            : ""),
      ),
    ].join("\n");
  }
}
