export type Run = { id: string; parentSessionId: string; runId: string };
type End = Run & { stopReason: string; lastAssistantMessage?: unknown };
type Notice = {
  id: string;
  source?: { kind?: string; senderSessionId?: string; stopReason?: string };
  content: { type: string; text?: string }[];
};
type Host = {
  inbox(): Notice[];
  status(signal: AbortSignal): Promise<"running" | "inactive" | undefined>;
  valid(): boolean;
  reconcile(event: End): void;
  interrupt(owner: object): void;
};

// A sendMessage receipt identifies an input, not a run. Buffer the typed
// lifecycle edges while sendMessage is pending, including a very fast end.
export class ResumeWatch {
  private readonly host: Host;
  private readonly previous: Set<string>;
  private readonly claimed = new Map<string, object>();
  private run?: Run;
  private terminal?: End;
  private replaced = false;
  private wake?: () => void;
  constructor(host: Host) {
    this.host = host;
    this.previous = new Set(host.inbox().map((m) => m.id));
  }
  start(run: Run) {
    if (this.run && this.run.runId !== run.runId) {
      this.replaced = true;
      this.wake?.();
    } else this.run = run;
  }
  claim(messageId: string, owner: object) {
    // An older run may have delivered its notice during descendant lookup.
    for (const m of this.host.inbox()) this.previous.add(m.id);
    this.claimed.set(messageId, owner);
  }
  end(event: End) {
    if (
      !this.run ||
      this.terminal ||
      event.runId !== this.run.runId ||
      event.id !== this.run.id ||
      event.parentSessionId !== this.run.parentSessionId
    )
      return;
    this.terminal = event;
    this.wake?.();
  }
  private notices() {
    return this.host
      .inbox()
      .filter(
        (m) =>
          m.id &&
          !this.previous.has(m.id) &&
          m.source?.kind === "subagent-settled" &&
          m.source.senderSessionId === this.run?.id &&
          m.source.stopReason,
      );
  }
  async wait(
    messageId: string,
    signal: AbortSignal,
    ms = 1800000,
    interval = 1000,
  ) {
    const deadline = Date.now() + ms;
    const host = this.host;
    return new Promise<End>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let finished = false;
      let checking = false;
      const cleanup = () => {
        finished = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        this.wake = undefined;
      };
      const rejectWait = (error: unknown) => {
        cleanup();
        reject(error);
      };
      const abort = () => rejectWait(signal.reason);
      const check = () => {
        if (finished) return;
        try {
          if (signal.aborted) return abort();
          if (!host.valid() || this.replaced)
            return rejectWait(Error("续接范围或运行已变化，结果待核对。"));
          const run = this.run;
          const consumed = messageId && this.claimed.get(messageId);
          if (this.terminal) {
            cleanup();
            if (consumed || this.terminal.stopReason !== "completed")
              resolve(this.terminal);
            else
              reject(
                Error("子会话已结束，无法确认本次消息已消费，结果待核对。"),
              );
            return;
          }
          const left = deadline - Date.now();
          const timeout = new Error(
            "Timed out waiting for OMO continuation " +
              (run?.id ?? "") +
              "，结果待核对。",
          );
          if (run && !checking && (left <= interval || this.notices().length)) {
            checking = true;
            // Never block cancellation or the real end event on a catalog query.
            const probe = AbortSignal.any([
              signal,
              AbortSignal.timeout(Math.min(interval, 1000)),
            ]);
            void host
              .status(probe)
              .then((status) => {
                if (finished || this.replaced || this.terminal || !host.valid())
                  return;
                checking = false;
                const candidates = this.notices();
                if (
                  status === "inactive" &&
                  consumed &&
                  candidates.length === 1
                ) {
                  const m = candidates[0];
                  // rc.4/5 notices do not carry runId. Only consider a *new*
                  // typed notice after consumption and confirmed inactivity.
                  const [, marker, ...body] = m.content;
                  const event = {
                    ...run,
                    stopReason: m.source!.stopReason!,
                    lastAssistantMessage:
                      marker?.text === "Its closing message:"
                        ? body.filter((p) => p.type === "text")
                        : undefined,
                  };
                  host.reconcile(event);
                  this.end(event);
                } else if (Date.now() >= deadline) {
                  if (status === "running" && consumed && !candidates.length) {
                    try {
                      host.interrupt(consumed);
                    } catch (cause) {
                      return rejectWait(
                        new Error(timeout.message + " (cleanup failed)", {
                          cause,
                        }),
                      );
                    }
                  }
                  rejectWait(timeout);
                }
              })
              .catch(() => {
                checking = false;
              });
          }
          clearTimeout(timer);
          if (left <= 0) {
            timer = setTimeout(
              () => rejectWait(timeout),
              Math.min(250, interval),
            );
          } else timer = setTimeout(check, Math.min(interval, left));
        } catch (error) {
          rejectWait(error);
        }
      };
      this.wake = check;
      signal.addEventListener("abort", abort, { once: true });
      check();
    });
  }
}

/** Reserve synchronously, including while native descendant lookup is pending. */
export class ChildResumeGate {
  private pending = new Set<string>();
  private submitted = new WeakMap<object, Set<string>>();
  async run<T>(
    id: string,
    prompt: string,
    step: object | undefined,
    send: () => Promise<T>,
  ): Promise<T> {
    if (this.pending.has(id)) throw Error("该子会话正在续接。");
    if (step) {
      const seen = this.submitted.get(step) ?? new Set<string>();
      const key = JSON.stringify([id, prompt]);
      if (seen.has(key)) throw Error("本轮已提交相同的子会话续接请求。");
      seen.add(key);
      this.submitted.set(step, seen);
    }
    this.pending.add(id);
    try {
      return await send();
    } finally {
      this.pending.delete(id);
    }
  }
}
