import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { z } from "zod";
import {
  BOULDER_COMPLETE_PROMPT,
  DEFAULT_STALE_WORK_THRESHOLD_MS,
  isWorkStale,
  formatDurationHuman,
  type planTaskRows,
} from "@dsh-omo/upstream";
import type { Plan } from "./plans.ts";

// Session state stays in DSH. Never recover task ownership from plan text.
const timing = z.object({
  key: z.string(),
  label: z.string(),
  title: z.string(),
  owner: z.string(),
  child: z.string(),
  agent: z.string(),
  category: z.string().optional(),
  start: z.number(),
  end: z.number().optional(),
  status: z.enum(["running", "completed", "cancelled"]),
});
export const workSchema = z.object({
  file: z.string(),
  workspace: z.string(),
  root: z.string(),
  start: z.number(),
  updated: z.number(),
  status: z.enum(["active", "completed", "paused"]),
  end: z.number().optional(),
  nudged: z.number().optional(),
  staleSince: z.number().optional(),
  tasks: z.array(timing),
});
export type Work = z.infer<typeof workSchema>;
type Store = {
  get(key: string): Work | undefined;
  put(key: string, value: Work): Promise<void>;
  update(key: string, fn: (work: Work) => Work): Promise<Work>;
};
export function rootOfWork(cwd: string) {
  const normalized = resolve(cwd);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}
type Ref = ReturnType<typeof planTaskRows>[number];
type Binding = { root: string; workspace: string; file: string };
export function binding(root: string, cwd: string, file: string): Binding {
  return { root, workspace: rootOfWork(cwd), file };
}
function keyFor(b: Binding) {
  return createHash("sha256")
    .update(JSON.stringify([b.root, b.workspace, b.file]))
    .digest("hex");
}
export function taskFor(plan: Plan) {
  // Final Wave requires separate reviewers for each independent verdict.
  // Their routing and resumption belong to AtlasReviews, not this task queue.
  const next = plan.tasks?.find(
    (t) => t.section === "todo" && t.status === "open",
  );
  if (!next || plan.tasks?.filter((t) => t.key === next.key).length !== 1)
    return;
  return next;
}
function settled(plan: Plan) {
  return plan.total > 0 && plan.completed === plan.total;
}
function currentTasks(work: Work, plan: Plan, now: number): Work["tasks"] {
  return work.tasks.flatMap((t) => {
    const matches = plan.tasks?.filter((r) => r.key === t.key);
    if (
      !matches ||
      matches.length !== 1 ||
      matches[0].section !== "todo" ||
      matches[0].title !== t.title
    )
      return [];
    const state = matches[0].status;
    if (state === "done") {
      if (t.status === "completed") return [t];
      return [
        { ...t, status: "completed" as const, end: Math.max(now, t.start) },
      ];
    }
    // Reopening a checked item can change its scope. Commission a new run
    // rather than offering an old child's work for the new task.
    if (t.status === "completed") return [];
    return [t];
  });
}
function breakdown(tasks: Work["tasks"]) {
  const index = (s: string) =>
    Number.parseInt(s.replace(/[^0-9]/g, ""), 10) || Number.POSITIVE_INFINITY;
  return [...tasks]
    .sort(
      (a, b) =>
        index(a.label) - index(b.label) || a.label.localeCompare(b.label),
    )
    .map(
      (t) =>
        "- " +
        t.label +
        " " +
        t.title +
        ": " +
        (t.end !== undefined
          ? formatDurationHuman(t.end - t.start)
          : "(no timing)"),
    )
    .join("\n");
}
function completion(work: Work) {
  return BOULDER_COMPLETE_PROMPT.replaceAll("{PLAN_NAME}", () =>
    work.file.replace(/\.md$/i, ""),
  )
    .replaceAll("{ELAPSED_HUMAN}", () =>
      formatDurationHuman((work.end ?? work.start) - work.start),
    )
    .replaceAll(
      "{TASK_BREAKDOWN}",
      () => breakdown(work.tasks) || "- (no task timings)",
    );
}

export class PlanWork {
  private readonly creating = new Map<string, Promise<void>>();
  private readonly store: Store;
  constructor(store: Store) {
    this.store = store;
  }
  get(b: Binding) {
    return this.store.get(keyFor(b));
  }
  private async ensure(b: Binding, now: number) {
    const key = keyFor(b);
    if (this.store.get(key)) return;
    const pending = this.creating.get(key);
    if (pending) return pending;
    const init = this.store.put(key, {
      ...b,
      start: now,
      updated: now,
      status: "active",
      tasks: [],
    });
    this.creating.set(key, init);
    try {
      await init;
    } finally {
      this.creating.delete(key);
    }
  }
  async start(b: Binding, plan: Plan, now = Date.now()) {
    await this.ensure(b, now);
    return this.store.update(keyFor(b), (w) => {
      const reopened = w.status === "completed" && !settled(plan);
      return {
        ...w,
        updated: now,
        status: reopened || w.status !== "completed" ? "active" : "completed",
        ...(reopened ? { end: undefined, nudged: undefined, start: now } : {}),
        staleSince: undefined,
        tasks: currentTasks(w, plan, now),
      };
    });
  }
  async bind(
    b: Binding,
    task: Ref,
    info: { child: string; agent: string; category?: string },
    now = Date.now(),
  ) {
    await this.ensure(b, now);
    return this.store.update(keyFor(b), (w) => {
      if (w.status !== "active") return w;
      const previous = w.tasks.find(
        (t) => t.key === task.key && t.title === task.title,
      );
      const next: z.infer<typeof timing> = {
        key: task.key,
        label: task.label,
        title: task.title,
        owner: b.root,
        ...info,
        start: previous?.status === "running" ? previous.start : now,
        status: "running",
      };
      return {
        ...w,
        updated: now,
        tasks: [...w.tasks.filter((t) => t.key !== task.key), next],
      };
    });
  }
  async pause(b: Binding, now = Date.now()) {
    if (!this.get(b)) return;
    await this.store.update(keyFor(b), (w) =>
      w.status !== "active" ? w : { ...w, status: "paused", updated: now },
    );
  }
  async cancel(b: Binding, id: string, now = Date.now()) {
    if (!this.get(b)) return;
    await this.store.update(keyFor(b), (w) => ({
      ...w,
      updated: now,
      tasks: w.tasks.map((t) =>
        t.child === id && t.status === "running"
          ? { ...t, status: "cancelled", end: Math.max(t.start, now) }
          : t,
      ),
    }));
  }
  async reconcile(
    b: Binding,
    plan: Plan,
    allowNotice: boolean,
    now = Date.now(),
  ) {
    await this.ensure(b, now);
    let notice: string | undefined;
    const work = await this.store.update(keyFor(b), (w) => {
      if (w.status === "paused") return w;
      if (
        w.status === "active" &&
        isWorkStale({
          lastActivityMs: w.updated,
          nowMs: now,
          thresholdMs: DEFAULT_STALE_WORK_THRESHOLD_MS,
        })
      )
        return { ...w, status: "paused", staleSince: now };
      const tasks = currentTasks(w, plan, now);
      if (!settled(plan))
        return {
          ...w,
          status: "active",
          updated: now,
          nudged: undefined,
          end: undefined,
          tasks,
        };
      const done: Work = {
        ...w,
        tasks,
        status: "completed",
        updated: now,
        end: w.end ?? Math.max(w.start, now),
      };
      if (allowNotice && done.nudged === undefined) {
        notice = completion(done);
        done.nudged = now;
      }
      return done;
    });
    return { work, notice };
  }
  async releaseNotice(b: Binding, reserved: Work) {
    if (reserved.nudged === undefined) return;
    await this.store.update(keyFor(b), (w) =>
      w.status === "completed" &&
      w.end === reserved.end &&
      w.nudged === reserved.nudged
        ? { ...w, nudged: undefined }
        : w,
    );
  }
  resume(b: Binding, plan: Plan, authorized: (id: string) => boolean) {
    const ref = taskFor(plan),
      w = this.get(b);
    if (!ref || !w || w.status !== "active") return "";
    const task = w.tasks.find(
      (t) =>
        t.key === ref.key &&
        t.title === ref.title &&
        t.status === "running" &&
        t.owner === b.root,
    );
    if (!task || !authorized(task.child)) return "";
    return (
      "\nResume the existing " +
      task.agent +
      " session for this plan item. Use subagent(session_id=" +
      JSON.stringify(task.child) +
      ', description="Continue", prompt="...", run_in_background=false) instead of spawning a duplicate.'
    );
  }
}
