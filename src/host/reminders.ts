import {
  REMINDER_MESSAGE,
  TARGET_TOOLS,
  buildReminderMessage,
  buildRetryGuidance,
  detectDelegateTaskError,
} from "@dsh-omo/upstream";

export function retryGuidance(body: string) {
  const canonical = body
    .replace(/^Error:\s*/i, "[ERROR] ")
    .replace("Unknown, disabled or non-auxiliary role:", "Unknown agent:")
    .replace("Unknown or disabled category:", "Unknown category:")
    .replace(
      "Specify exactly one enabled auxiliary role or category.",
      "Must provide either category or subagent_type",
    )
    .replace("技能不可用:", "Skills not found:");
  const failure = detectDelegateTaskError(canonical);
  if (!failure) return "";
  return buildRetryGuidance(failure).replace(/\btask\(/g, "subagent(");
}

type State = {
  delegated: boolean;
  search: number;
  work: number;
  shown: boolean;
};
const workTools = new Set([
  "edit",
  "write",
  "bash",
  "pwsh",
  "read",
  "grep",
  "glob",
]);
export class UsageReminders {
  private states = new Map<string, State>();
  clear(id: string) {
    this.states.delete(id);
  }
  delegate(id: string) {
    this.states.set(id, { delegated: true, search: 0, work: 0, shown: false });
  }
  observe(
    id: string,
    role: string,
    name: string,
    disabled: string[],
    skills: () => { name: string; location: string }[],
  ) {
    const state = this.states.get(id) ?? {
      delegated: false,
      search: 0,
      work: 0,
      shown: false,
    };
    if (state.delegated) return "";
    this.states.set(id, state);
    const messages: string[] = [];
    const alias = name
      .toLowerCase()
      .replace(/^mcp__(.+?)__/, "$1_")
      .replace(/^web_fetch$/, "webfetch");
    if (
      !disabled.includes("agent-usage-reminder") &&
      TARGET_TOOLS.has(alias) &&
      state.search < 3
    ) {
      state.search++;
      messages.push(REMINDER_MESSAGE);
    }
    if (
      !disabled.includes("category-skill-reminder") &&
      (role === "sisyphus" || role === "atlas") &&
      !state.shown &&
      workTools.has(name) &&
      ++state.work >= 3
    ) {
      state.shown = true;
      messages.push(buildReminderMessage(skills()));
    }
    return messages.join("\n").replace(/\btask\(/g, "subagent(");
  }
}
