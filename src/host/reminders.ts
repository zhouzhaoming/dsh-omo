import {
  TARGET_TOOLS,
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

type Context = {
  canUseRole: (id: string) => boolean;
  canUseSkill?: (name: string) => boolean;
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
const localSearch = new Set(["read", "grep", "safe_grep", "glob", "safe_glob"]);
const skillId = (name: string) => (name === "git-master" ? "git" : name);

// Retain the upstream per-session limits. Only current-request evidence and
// known skill IDs inform the reminder. Never interpolate user text or paths.
function initial() {
  return {
    delegated: false,
    search: 0,
    work: 0,
    shown: false,
    suggested: new Set<string>(),
    local: false,
    external: false,
    offline: false,
    mentioned: new Set<string>(),
    loaded: new Set<string>(),
  };
}

export class UsageReminders {
  private states = new Map<string, ReturnType<typeof initial>>();
  private state(id: string) {
    let state = this.states.get(id);
    if (!state) {
      state = initial();
      this.states.set(id, state);
    }
    return state;
  }
  clear(id: string) {
    this.states.delete(id);
  }
  delegate(id: string) {
    this.state(id).delegated = true;
  }
  begin(
    id: string,
    text: string,
    offline: boolean,
    known: (name: string) => boolean,
  ) {
    const state = this.state(id);
    state.local = state.external = false;
    state.offline = offline;
    state.suggested.clear();
    state.mentioned.clear();
    state.loaded.clear();
    if (state.delegated || state.shown) return;
    // Skill names are hints only. Let the model judge semantic matches using
    // the native DSH skill catalog instead of guessing from the first entry.
    for (const name of text.toLowerCase().match(/[a-z0-9_-]+/g) ?? []) {
      if (name.length >= 3 && known(name)) state.mentioned.add(name);
    }
  }
  loaded(id: string, name: string) {
    if (name) this.state(id).loaded.add(skillId(name));
  }
  observe(
    id: string,
    role: string,
    name: string,
    disabled: string[],
    context: Context,
  ) {
    const state = this.state(id);
    if (state.delegated) return "";
    const alias = name
      .toLowerCase()
      .replace(/^mcp__(.+?)__/, "$1_")
      .replace(/^web_fetch$/, "webfetch");
    const search = alias === "web_search" || TARGET_TOOLS.has(alias);
    const local = localSearch.has(alias);
    if (local) state.local = true;
    else if (search) state.external = true;

    const channel = local ? "local" : "external";
    const usageDue = search && !state.suggested.has(channel) &&
      state.search < 3 && !disabled.includes("agent-usage-reminder");
    const workDue =
      !state.shown &&
      (role === "sisyphus" || role === "atlas") &&
      workTools.has(name) &&
      !disabled.includes("category-skill-reminder") &&
      ++state.work >= 3;
    if (!usageDue && !workDue) return "";

    const hints: string[] = [];
    const explore =
      (workDue ? state.local : local) && context.canUseRole("explore");
    const librarian =
      (workDue ? state.external : !local) &&
      !state.offline &&
      context.canUseRole("librarian");
    if (explore)
      hints.push("For an independent local code trace, consider Explore.");
    if (librarian)
      hints.push(
        "For an independent public reference check, consider Librarian. Respect network restrictions.",
      );

    const messages: string[] = [];
    if (usageDue && (local ? explore : librarian)) {
      state.search++;
      state.suggested.add(channel);
      messages.push("[Agent Usage Reminder]");
    }
    if (workDue) {
      state.shown = true;
      if (!usageDue && state.suggested.size && !state.mentioned.size &&
          !state.loaded.size && (!state.local || state.suggested.has("local")) &&
          (!state.external || state.suggested.has("external")))
        return context.canUseSkill
          ? "[Category+Skill Reminder]\nUse the current DSH skill catalog only for a clear match."
          : "";
      messages.push("[Category+Skill Reminder]");
      const skills = [...state.mentioned]
        .filter(
          (n) => !state.loaded.has(skillId(n)) && context.canUseSkill?.(n),
        )
        .slice(0, 2);
      if (skills.length)
        hints.push(
          "Consider these explicitly mentioned skills only if applicable and permitted: " +
            skills.join(", ") +
            ".",
        );
      if (state.loaded.size)
        hints.push(
          "Reuse skills already loaded for this task. Do not reload them.",
        );
      else if (!skills.length && context.canUseSkill)
        hints.push("Use the current DSH skill catalog only for a clear match.");
      if (!state.local && !state.external)
        hints.push(
          "Check enabled specialists before choosing a category for independent work.",
        );
    }
    if (!messages.length) return "";
    return [
      ...messages,
      "Finish simple or already covered work directly. Delegate only distinct remaining work. Avoid duplicate searches.",
      ...hints,
    ].join("\n");
  }
}
