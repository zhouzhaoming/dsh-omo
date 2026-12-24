import { createContext, Script } from "node:vm";
import {
  LineStream,
  MonitorRingBuffer,
  MonitorBatcher,
  createMonitorFilter,
  formatMonitorBatch,
  type MonitorBatch,
  type MonitorLine,
} from "@dsh-omo/upstream";
import type { MonitorSettings } from "../config";

export function monitorOptions(settings: MonitorSettings) {
  return {
    maxMonitorsPerSession: settings.maxMonitorsPerSession ?? 3,
    maxRuntimeMs: settings.maxRuntimeMs ?? 1800000,
    batchMaxLines: settings.batchMaxLines ?? 50,
    batchMaxBytes: settings.batchMaxBytes ?? 16384,
    flushIntervalMs: settings.flushIntervalMs ?? 1000,
    ringMaxLines: settings.ringMaxLines ?? 1000,
    lineMaxBytes: settings.lineMaxBytes ?? 8192,
    patternMaxLength: settings.patternMaxLength ?? 512,
  };
}

// An optional DSH restriction, never an alternative to native tool authorization.
// Exact commands may include quoting. Program entries only admit simple arguments.
export function allowedMonitorCommand(command: string, allow?: string[]) {
  if (!command.trim()) return false;
  if (allow === undefined) return true;
  if (allow.includes(command)) return true;
  return (
    /^[\w.\/:\\-]+(?:[ \t]+[\w.\/:\\-]+)*$/.test(command) &&
    allow.includes(command.split(/[ \t]/, 1)[0])
  );
}

export function compileFilter(
  pattern: string | undefined,
  options: ReturnType<typeof monitorOptions>,
) {
  const { filter, error } = createMonitorFilter(pattern, options);
  if (!filter) throw Error("monitor_start match_pattern rejected: " + error);
  if (!pattern || /^[\p{L}\p{N} _^$./:|-]+$/u.test(pattern))
    return filter.matches;
  // Keep the upstream check and also bound execution time for ambiguous
  // alternations/backreferences. The pattern and line are data, never code.
  const context = createContext(
    { pattern, line: "" },
    { codeGeneration: { strings: false, wasm: false } },
  );
  new Script("const re = new RegExp(pattern)").runInContext(context);
  const test = new Script("re.test(line)");
  return (line: string): boolean => {
    context.line = line;
    return test.runInContext(context, { timeout: 50 });
  };
}

type MonitorStatus = "running" | "stopped" | "failed" | "exited";
interface Handle {
  id: string;
  label: string;
  mode: "idle" | "live_safe";
  startedAt: string;
  status: MonitorStatus;
  exitCode?: number;
}
export interface JobRead {
  chunks: readonly { text: string; channel?: string; gapBefore?: boolean }[];
  next: number;
  lossy: boolean;
}
export class MonitorStream {
  private readonly decoders: Record<MonitorLine["stream"], LineStream>;
  private readonly batcher: MonitorBatcher;
  readonly ring: MonitorRingBuffer;
  private sequence = 0;
  private done = false;
  private loss = false;
  private encoder = new TextEncoder();
  offset = 0;
  readonly handle: Handle;
  private readonly opts: ReturnType<typeof monitorOptions>;
  private readonly matches: (text: string) => boolean;
  constructor(
    handle: Handle,
    opts: ReturnType<typeof monitorOptions>,
    matches: (text: string) => boolean,
    deliver: (text: string, batch: MonitorBatch) => void,
  ) {
    this.handle = handle;
    this.opts = opts;
    this.matches = matches;
    this.decoders = {
      stdout: new LineStream(opts),
      stderr: new LineStream(opts),
    };
    this.ring = new MonitorRingBuffer(opts);
    this.batcher = new MonitorBatcher(opts);
    this.batcher.onBatch((batch) => {
      if (this.handle.status === "stopped") return;
      const current = {
        ...batch,
        monitorId: handle.id,
        stillRunning: handle.status === "running",
      };
      deliver(
        formatMonitorBatch(handle, current, this.ring.getCounters()),
        current,
      );
    });
  }
  private consume(
    stream: MonitorLine["stream"],
    decoded: ReturnType<LineStream["feed"]>,
  ) {
    for (const line of decoded.lines) {
      const item: MonitorLine = {
        stream,
        seq: ++this.sequence,
        text: line.text,
        ...(line.truncated ? { truncated: true } : {}),
      };
      const matched = this.matches(line.text);
      this.ring.push(item, matched);
      if (matched) this.batcher.push(item);
    }
  }
  read(read: JobRead) {
    if (this.done || read.next <= this.offset) return;
    this.offset = read.next;
    let loss = read.lossy;
    for (const chunk of read.chunks) {
      const channel = chunk.channel === "stderr" ? "stderr" : "stdout";
      if (loss || chunk.gapBefore) {
        // A native retention gap must not join two unrelated pieces of text.
        this.loss = true;
        for (const key of ["stdout", "stderr"] as const)
          if (loss || key === channel)
            this.decoders[key] = new LineStream(this.opts);
        loss = false;
      }
      this.consume(
        channel,
        this.decoders[channel].feed(this.encoder.encode(chunk.text)),
      );
    }
  }
  query(opts: Parameters<MonitorRingBuffer["query"]>[0]) {
    return {
      ...this.ring.query(opts),
      ...(this.loss ? { native_output_loss: true } : {}),
    };
  }
  finish(status: Exclude<MonitorStatus, "running">, exitCode?: number) {
    if (this.done) return;
    this.done = true;
    this.handle.status = status;
    this.handle.exitCode = exitCode;
    try {
      this.consume("stdout", this.decoders.stdout.flush());
      this.consume("stderr", this.decoders.stderr.flush());
      if (status !== "stopped") this.batcher.flushNow({ allowEmpty: true });
    } finally {
      this.batcher.destroy();
    }
  }
  dispose() {
    this.done = true;
    this.batcher.destroy();
  }
}
