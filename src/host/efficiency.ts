import type { Quality } from "./child-result.ts";

type Usage = {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
};
const totals = () => ({ input: 0, output: 0, cache: 0 });
type Totals = ReturnType<typeof totals>;
function format(t: Totals) {
  return "输入 " + t.input + "，输出 " + t.output + "，缓存读取 " + t.cache;
}

// Lifetime is the current DSH request. No prompt text, commands or paths in
// the statistics output. Replayed events must not count as new inference.
export class Efficiency {
  private started = Date.now();
  private stopped?: number;
  private first?: number;
  private waveEnded?: number;
  private handoff?: number;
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
  start(count: number) {
    this.first ??= Date.now();
    this.high = Math.max(this.high, count);
  }
  finish(id: string, status: Quality, running: number, writer: boolean) {
    if (!running) this.waveEnded ??= Date.now();
    if (writer) {
      this.handoff = Date.now();
      this.post = 0;
    }
    this.final.set(id, status);
    if (status === "missing") this.missing++;
  }
  recovery() {
    this.fixes++;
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
    const t = parent ? this.usage.parent : this.usage.children;
    t.input += usage.inputTokens ?? 0;
    t.output += usage.outputTokens ?? 0;
    t.cache += usage.cacheReadTokens ?? 0;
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
    return [
      "OMO · 最近一次请求（本机内存统计）",
      "总耗时 " +
        seconds(this.started) +
        "，首批子任务 " +
        seconds(this.first, this.waveEnded) +
        "，峰值并发 " +
        this.high,
      "主代理 Token · " + format(this.usage.parent),
      "子代理 Token · " + format(this.usage.children),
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
    ].join("\n");
  }
}
