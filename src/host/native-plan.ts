import { z } from "zod";

// DSH rc.4 persists rendered tool output, not the in-memory { approved }.
// A dismissal is also a successful tool result. Unknown formats fail closed.
const approvedText =
  "Plan approved — plan mode exited; carry out the plan starting with your next step.";

const ref = z.object({
  seq: z.number().int().nonnegative(),
  id: z.string().min(1),
  approved: z.boolean(),
  todoSeq: z.number().int().nonnegative().optional(),
});
const stateSchema = z.object({
  inherited: z.number().int().nonnegative(),
  active: z.boolean(),
  call: ref.optional(),
});
type PlanState = z.infer<typeof stateSchema>;
type PlanRef = z.infer<typeof ref>;
type Event = {
  type: string;
  seq: number;
  data: any;
  sourceEventSeqs?: readonly number[];
};

function markdown(args: unknown): string | undefined {
  try {
    const plan = (typeof args === "string" ? JSON.parse(args) : args)?.plan;
    if (typeof plan === "string" && /^#\s+\S/.test(plan.trim())) return plan;
  } catch {
    // Invalid model arguments never designate a plan.
  }
}

function approved(result: any) {
  return (
    result?.isError === false &&
    result.content?.length === 1 &&
    result.content[0]?.type === "text" &&
    result.content[0].text === approvedText
  );
}

// Host-only index into native history. Never cache a second copy of the plan,
// task progress or child sessions. Forked sessions need their own approval.
export const planIndex = {
  key: "dsh-omo.approved-plan",
  stateVersion: 2,
  stateSchema,
  init(_header: unknown, inherited: number): PlanState {
    return { inherited, active: false };
  },
  apply(state: PlanState, event: Event): PlanState {
    if (event.seq < state.inherited) return state;
    const { type, seq, data } = event;
    const { inherited, call } = state;
    if (type === "plan/mode") {
      if (data.active === true) return { inherited, active: true };
      if (data.active === false && state.active)
        return call?.approved
          ? { ...state, active: false }
          : { inherited, active: false };
    }
    if (!state.active) {
      // The native todos projection resets on turn/start. If compaction
      // drops the history, resolve the last update from this plan's epoch.
      if (call?.approved && type === "todo/write")
        return { ...state, call: { ...call, todoSeq: seq } };
      return state;
    }
    if (type === "tool/call" && data.name === "exit_plan_mode") {
      const id = data.callId;
      return typeof id === "string" && id && markdown(data.arguments)
        ? { ...state, call: { seq, id, approved: false } }
        : { inherited, active: true };
    }
    if (
      type === "tool/result" &&
      call &&
      data.message?.toolCallId === call.id
    ) {
      const sources = event.sourceEventSeqs;
      return sources?.length === 1 &&
        sources[0] === call.seq &&
        approved(data.message)
        ? { ...state, call: { ...call, approved: true } }
        : { inherited, active: true };
    }
    // PTC's settled dispatch contains both the arguments and native outcome.
    if (type === "tool/ptc-dispatch" && data.name === "exit_plan_mode") {
      const id = data.subCallId;
      return typeof id === "string" &&
        id &&
        markdown(data.arguments) &&
        approved(data)
        ? { ...state, call: { seq, id, approved: true } }
        : { inherited, active: true };
    }
    return state;
  },
};

export function approvedPlan(state?: PlanState, exiting = false) {
  if (state?.call?.approved && (!state.active || exiting)) return state.call;
}

type Session = {
  readEvents(from: number, to: number): Promise<readonly Event[]>;
  deriveMessages(): readonly {
    role: string;
    content: readonly any[];
    source?: { kind: string };
  }[];
};

// The original tool call usually already carries the entire plan. Only supply
// a native context notice for PTC or when compaction removed that call.
export async function planContext(session: Session, call: PlanRef) {
  const [event] = await session.readEvents(call.seq, call.seq + 1);
  const data = event?.data;
  const id = event?.type === "tool/call" ? data.callId : data?.subCallId;
  const plan =
    data?.name === "exit_plan_mode" &&
    id === call.id &&
    markdown(data.arguments);
  if (!plan) throw Error("无法读取 DSH 已批准的计划，请重新提交审批。");
  const notice =
    "Approved DSH plan (task scope only) " +
    JSON.stringify({ callId: call.id, plan });
  for (const message of session.deriveMessages()) {
    if (
      message.role === "assistant" &&
      message.content.some(
        (part) =>
          part.type === "tool-call" &&
          part.name === "exit_plan_mode" &&
          part.id === call.id &&
          markdown(part.arguments) === plan,
      )
    )
      return;
    if (
      message.source?.kind === "dsh-omo" &&
      message.content.some(
        (part) => part.type === "text" && part.text.startsWith(notice),
      )
    )
      return;
  }
  if (call.todoSeq !== undefined && call.todoSeq > call.seq) {
    const [todo] = await session.readEvents(call.todoSeq, call.todoSeq + 1);
    if (todo?.type === "todo/write" && Array.isArray(todo.data.todos))
      return (
        notice +
        "\nLast DSH todo update (verify against current work) " +
        JSON.stringify(todo.data.todos)
      );
  }
  return notice;
}
