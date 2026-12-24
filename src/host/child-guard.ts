import type { Settings } from "../config";
import {
  recordToolCall,
  detectRepetitiveToolUse,
  resolveCircuitBreakerSettings,
} from "@dsh-omo/upstream";

type ChildWindow = {
  count: number;
  window?: ReturnType<typeof recordToolCall>;
  stopped?: boolean;
};

/** A tool/call is emitted once by DSH. Compaction may replay tool/result. */
export class ChildGuard {
  private readonly windows = new Map<string, ChildWindow>();
  clear(id: string) {
    this.windows.delete(id);
  }
  record(
    id: string,
    name: string,
    args: unknown,
    option: Settings["circuitBreaker"],
  ) {
    const state: ChildWindow = this.windows.get(id) ?? { count: 0 };
    if (state.stopped) return;
    this.windows.set(id, state);
    const limits = resolveCircuitBreakerSettings({ circuitBreaker: option });
    state.count++;
    let input;
    try {
      const decoded = typeof args === "string" ? JSON.parse(args) : args;
      if (decoded && typeof decoded === "object" && !Array.isArray(decoded))
        input = decoded;
      state.window = recordToolCall(state.window, name, limits, input);
    } catch {
      // Unknown input still counts toward the total, not a repeated signature.
      state.window = recordToolCall(undefined, name, limits, null);
    }
    const repetition = detectRepetitiveToolUse(state.window);
    const reason =
      limits.enabled && repetition.triggered
        ? "连续 " + repetition.repeatedCount + " 次以相同参数调用 " + name
        : state.count >= limits.maxToolCalls
          ? "工具调用达到 " + limits.maxToolCalls + " 次"
          : "";
    if (!reason) return;
    state.stopped = true;
    return reason;
  }
}
