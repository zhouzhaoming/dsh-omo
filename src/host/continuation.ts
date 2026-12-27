interface TodoItem {
  status: "pending" | "in_progress" | "completed";
  content: string;
}
interface State {
  todos: TodoItem[];
  protected?: boolean;
  signature?: string;
  repeats: number;
  hold: boolean;
  suspended?: boolean;
}
// DSH keeps the original todo/write projection across compaction. Protect that
// list until the first deliberate edit or turn boundary. Never replay a write.
const bootstrap = new Set([
  "Complete ALL implementation tasks",
  "Pass Final Verification Wave - ALL reviewers APPROVE",
]);
function bootstrapOnly(items: TodoItem[]) {
  return (
    items.length > 0 && items.every((item) => bootstrap.has(item?.content))
  );
}
export class Continuations {
  private states = new Map<string, State>();
  // Suppress synthetic reminders only. The agent can still use allowed tools.
  suspend(id: string) {
    const state = this.states.get(id);
    if (state) state.suspended = true;
  }
  held(id: string) {
    return this.states.get(id)?.hold === true;
  }
  clear(id: string) {
    this.states.delete(id);
  }
  protect(id: string, proposed: unknown): TodoItem[] | undefined {
    const state = this.states.get(id);
    if (state?.protected && Array.isArray(proposed) && bootstrapOnly(proposed))
      return state.todos;
  }
  observe(id: string, type: string, data: any) {
    if (type === "turn/start" || type === "turn/end") {
      this.clear(id);
      if (type === "turn/start")
        this.states.set(id, { hold: false, todos: [], repeats: 0 });
      return;
    }
    if (type === "todo/write") {
      const old = this.states.get(id);
      this.states.set(id, {
        signature: old?.signature,
        repeats: old?.repeats ?? 0,
        hold: old?.hold ?? false,
        suspended: old?.suspended,
        protected:
          old?.protected &&
          JSON.stringify(old.todos) === JSON.stringify(data.todos),
        todos: data.todos,
      });
    }
    const state = this.states.get(id);
    if (!state) return;
    if (type === "compaction/end" && !data.error)
      state.protected = state.todos.length > 0 && !bootstrapOnly(state.todos);
    if (
      type === "tool/result" &&
      data.message?.isError &&
      /denied|forbidden|user reject|拒绝|权限不足/i.test(
        JSON.stringify(data.message.content),
      )
    )
      state.hold = true;
    if (
      type === "tool/call" &&
      ["ask_user_question", "question"].includes(data.name)
    )
      state.hold = true;
  }
  next(id: string, maxStagnation: number) {
    const state = this.states.get(id);
    if (!state || state.hold || state.suspended) return;
    const todo = state.todos.filter((item) => item.status !== "completed");
    if (!todo.length) return;
    const signature = JSON.stringify(todo);
    state.repeats = signature === state.signature ? state.repeats + 1 : 0;
    state.signature = signature;
    if (state.repeats >= maxStagnation) return;
    return todo;
  }
}
