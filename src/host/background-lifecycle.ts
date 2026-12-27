import type { BackgroundSettings } from "../config.ts";
import {
  POLLING_INTERVAL_MS,
  TASK_CLEANUP_DELAY_MS,
  checkAndInterruptStaleTasks,
  pruneStaleTasksAndNotifications,
  type PollTask,
} from "@dsh-omo/upstream";

interface NativeRun {
  id: string;
  parentSessionId: string;
  runId: string;
}
interface Clock extends NativeRun {
  task: PollTask;
  revision: number;
  timeout?: string;
  completedAt?: number;
}
interface BackgroundHost {
  config(): BackgroundSettings;
  status(run: NativeRun): "running" | "idle" | "missing" | "foreign";
  exists(id: string): Promise<"exists" | "missing" | "unknown">;
  interrupt(run: NativeRun, reason: string): void | Promise<void>;
  warn(e: unknown): void;
}

// Only clocks and timeout reasons are transient. The DSH task catalog,
// notifications, child ownership and retained transcripts remain authoritative.
export class BackgroundLifecycle {
  private readonly clocks = new Map<string, Clock>();
  private timer?: ReturnType<typeof setInterval>;
  private polling = false;
  private closed = false;
  private readonly host: BackgroundHost;
  constructor(host: BackgroundHost) {
    this.host = host;
  }
  // A native resume can be synchronous or come from the DSH control panel.
  // Either way its new run id invalidates metadata from the previous epoch.
  invalidate(run: NativeRun) {
    const prior = this.clocks.get(run.id);
    if (prior && prior.runId !== run.runId) {
      this.clocks.delete(run.id);
      this.idle();
    }
  }
  detach(parent: string) {
    for (const [id, c] of this.clocks)
      if (c.parentSessionId === parent) this.clocks.delete(id);
    this.idle();
  }
  start(run: NativeRun, team = false, now = Date.now()) {
    if (this.closed || this.clocks.get(run.id)?.runId === run.runId) return;
    const { id, parentSessionId, runId } = run;
    this.clocks.set(id, {
      id,
      parentSessionId,
      runId,
      revision: 0,
      task: {
        id,
        sessionId: id,
        status: "running",
        startedAt: new Date(now),
        ...(team ? { teamRunId: parentSessionId } : {}),
      },
    });
    if (!this.timer) {
      this.timer = setInterval(
        () => void this.poll().catch((e) => this.host.warn(e)),
        POLLING_INTERVAL_MS,
      );
      this.timer.unref();
    }
  }
  observe(id: string, now = Date.now()) {
    const c = this.clocks.get(id);
    if (!c || c.completedAt !== undefined || c.timeout) return;
    const last =
      c.task.progress?.lastUpdate.getTime() ?? c.task.startedAt.getTime();
    c.task.progress = {
      toolCalls: 0,
      lastUpdate: new Date(Math.max(now, last)),
    };
    c.revision++;
  }
  end(info: NativeRun & { stopReason: string }, now = Date.now()) {
    const c = this.clocks.get(info.id);
    if (
      !c ||
      c.runId !== info.runId ||
      c.parentSessionId !== info.parentSessionId ||
      c.completedAt !== undefined
    )
      return;
    c.completedAt = Math.max(c.task.startedAt.getTime(), now);
    c.revision++;
    if (info.stopReason === "completed") c.timeout = undefined;
  }
  details(parent: string, id: string, now = Date.now()) {
    const c = this.clocks.get(id);
    if (!c || c.parentSessionId !== parent) return;
    return {
      elapsedMs: Math.max(
        0,
        (c.completedAt ?? now) - c.task.startedAt.getTime(),
      ),
      ...(c.timeout ? { timeoutReason: c.timeout } : {}),
    };
  }
  private idle() {
    if (this.clocks.size === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
  async poll(now = Date.now()) {
    if (this.closed || this.polling) return;
    this.polling = true;
    const stops: Promise<void>[] = [];
    try {
      const config = this.host.config();
      const tasks = new Map<string, PollTask>();
      const sessionStatuses: Record<string, { type: string }> =
        Object.create(null);
      const pending = new Map<
        string,
        { c: Clock; revision: number; status: string }
      >();
      const expired = new Map<string, string>();
      for (const [id, c] of this.clocks) {
        if (c.completedAt !== undefined) {
          if (
            now - c.completedAt >=
            (config.taskCleanupDelayMs ?? TASK_CLEANUP_DELAY_MS)
          )
            this.clocks.delete(id);
          continue;
        }
        const status = this.host.status(c);
        if (status === "foreign") {
          this.clocks.delete(id);
          continue;
        }
        if (c.timeout) continue;
        if (status !== "missing") sessionStatuses[id] = { type: status };
        tasks.set(id, c.task);
        pending.set(id, { c, revision: c.revision, status });
      }
      if (!tasks.size) return;
      const confirmations = new Map<
        string,
        Promise<"exists" | "missing" | "unknown">
      >();
      const exists = (id: string) => {
        let p = confirmations.get(id);
        if (!p) {
          p = this.host.exists(id).catch(() => "unknown" as const);
          confirmations.set(id, p);
        }
        return p;
      };
      const state = { sessionStatuses, now };
      pruneStaleTasksAndNotifications({
        ...state,
        tasks,
        notifications: new Map(),
        taskTtlMs: config.taskTtlMs,
        taskCleanupDelayMs: config.taskCleanupDelayMs,
        onTaskPruned: (id, _task, message) =>
          expired.set(id, message + " (backgroundTask.taskTtlMs)"),
      });
      await checkAndInterruptStaleTasks({
        ...state,
        config,
        tasks: [...tasks.values()].filter((t) => !expired.has(t.id)),
        getSessionActivity: async (id) => {
          const c = this.clocks.get(id);
          if (!c || c.completedAt !== undefined)
            return { type: "unavailable" as const };
          return c.task.progress
            ? {
                type: "activity" as const,
                activity: c.task.progress.lastUpdate,
              }
            : { type: "missing" as const };
        },
        client: {
          exists,
          expired: (task, key, reason, minutes, suffix) =>
            expired.set(
              task.id,
              "Stale timeout (" +
                reason +
                " for " +
                minutes +
                "min" +
                suffix +
                "). This is a FINAL cancellation - do NOT create a replacement task. If the timeout is too short, increase 'backgroundTask." +
                key +
                "' in the DSH plugin settings.",
            ),
        },
      });
      for (const [id, reason] of expired) {
        const item = pending.get(id);
        if (!item) continue;
        const { c, revision, status } = item;
        // DSH can detach an idle child and keep its durable session. A
        // failed catalog read, like a delayed notification, is not deletion.
        if (status === "missing" && (await exists(id)) !== "missing") continue;
        if (
          this.closed ||
          this.clocks.get(id) !== c ||
          c.revision !== revision ||
          this.host.status(c) !== status
        )
          continue;
        stops.push(this.stop(c, reason, status === "missing", now));
      }
    } finally {
      this.polling = false;
      this.idle();
    }
    // Other children may need polling while DSH is still stopping these.
    // Each pending stop holds only its own clock via c.timeout.
    await Promise.all(stops);
  }
  private async stop(c: Clock, reason: string, missing: boolean, now: number) {
    c.timeout = reason;
    try {
      await this.host.interrupt(c, reason);
      // A missing session may no longer emit a native end event. Retire
      // that run only after DSH confirms the stop, never on rejection.
      if (missing && this.clocks.get(c.id) === c && c.completedAt === undefined)
        this.end({ ...c, stopReason: "aborted" }, now);
    } catch (error) {
      if (this.clocks.get(c.id) === c && c.completedAt === undefined)
        c.timeout = undefined;
      this.host.warn(error);
    }
  }
  close() {
    this.closed = true;
    this.clocks.clear();
    this.idle();
  }
}
