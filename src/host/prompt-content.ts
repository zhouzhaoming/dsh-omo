import {
  LABELS,
  isBuiltinRole,
  type ModelSelection,
  type Settings,
} from "../config.ts";
import { goalStrategy } from "../mode-prompts.ts";
import {
  hasDefaultEnvironment,
  modelCore,
  modelLine,
  renderTemplate,
  isDefaultCore,
  type PromptValues,
} from "../prompt-template.ts";

type PromptApi = Pick<
  typeof import("@dsh-omo/upstream"),
  | "rolePrompt"
  | "categoryPrompt"
  | "getNativePromptSource"
  | "createEnvContext"
  | "buildSystemContentWithTokenLimit"
>;
type Input = {
  settings: Settings;
  role: string;
  category?: string;
  current?: ModelSelection;
  cwd?: string;
  available: unknown[];
  tools: string[];
  skills: unknown[];
  categories: unknown[];
  board: boolean;
  budgetedContext?: string; // Pre-template sessions have an already combined snapshot.
  promptBudget?: { limit: number; skills: string };
};

// Rebuild for the model DSH selected for this request, including fallback and
// resumed child sessions. Only template fields are interpolated, never skills,
// tool results, user messages or previously rendered text.
export function promptRenderer(input: Input, api: PromptApi) {
  const { settings: s, role, current, cwd } = input;
  const definition = s.roles[role];
  const group = input.category ?? definition?.category;
  const category = group ? s.categories[group] : undefined;
  const model = current ? current.provider + "/" + current.model : "";
  const environment = !s.disableOmoEnv;
  let roleText: string | undefined, groupText: string | undefined;
  function builtinRole() {
    if (roleText !== undefined) return roleText;
    const raw = api.rolePrompt(
      role,
      model,
      input.available,
      input.tools,
      input.skills,
      input.categories,
      undefined,
      definition?.allowNonGptModel,
      input.board,
    );
    roleText = environment
      ? raw
      : raw.replace(/<workstation>[\s\S]*?<\/workstation>\n*/, "");
    return roleText;
  }
  const builtinCategory = () =>
    (groupText ??= group ? api.categoryPrompt(group) : "");
  const liveCore = () => modelCore(builtinRole());
  const defaultRole = () => {
    const body = builtinRole();
    return environment &&
      cwd &&
      hasDefaultEnvironment(role) &&
      !body.includes("<omo-env>")
      ? body + "\n\n" + api.createEnvContext()
      : body;
  };
  function render(text: string, kind: "role" | "category" | "goal") {
    if (!text.includes("{{")) return text;
    const values: PromptValues = {
      get "omo.default"() {
        if (kind === "goal") return goalStrategy.source;
        return kind === "role" ? defaultRole() : builtinCategory();
      },
      get "omo.modelCore"() {
        return liveCore();
      },
      get "omo.coreRef"() {
        return /^<omo-model-core ref="([a-f0-9]+)"/.exec(liveCore())?.[1] ?? "";
      },
      get "system.workstation"() {
        if (!environment) return "";
        const source = liveCore() || api.rolePrompt("oracle", model);
        return (
          /<workstation>\n([\s\S]*?)\n<\/workstation>/.exec(source)?.[1] ?? ""
        );
      },
      get "omo.environment"() {
        return environment && cwd ? api.createEnvContext() : "";
      },
      "model.provider": current?.provider ?? "",
      "model.id": current?.model ?? "",
      "model.full": model,
      get "model.preset"() {
        return api.getNativePromptSource();
      },
      "model.reasoningEffort": current?.reasoningEffort ?? "default",
      "role.id": role,
      "role.name": definition?.name?.trim() || LABELS[role] || role,
      "category.id": group ?? "",
      "category.name": group
        ? category?.name?.trim() || LABELS[group] || group
        : "",
      "workspace.cwd": environment ? (cwd ?? "") : "",
      "system.platform": environment ? process.platform : "",
      "system.arch": environment ? process.arch : "",
      get "system.locale"() {
        return environment
          ? Intl.DateTimeFormat().resolvedOptions().locale
          : "";
      },
      get "system.timezone"() {
        return environment
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "";
      },
    };
    const expand = (part: string) =>
      renderTemplate(part, values, s.promptVariables);
    // Preserve JSON escaping even in a hand-edited core.
    if (kind === "role" && text.includes(modelLine)) {
      const identity = /^Model: .+$/m.exec(liveCore())?.[0];
      if (identity) return text.split(modelLine).map(expand).join(identity);
    }
    return expand(text);
  }
  return { render, defaultRole, builtinCategory, group, category, definition };
}

export function promptContent(input: Input, api: PromptApi) {
  const { role, promptBudget } = input;
  const { render, defaultRole, builtinCategory, group, category, definition } =
    promptRenderer(input, api);
  let template = definition?.prompt ?? definition?.originalPrompt;
  if (template?.includes("<omo-model-core ") && isBuiltinRole(role)) {
    // Rebuild dynamic data when only the role prose changed.
    const preview = modelCore(api.rolePrompt(role, ""));
    const stored = modelCore(template);
    if (isDefaultCore(stored, preview))
      template = "{{omo.modelCore}}" + template.slice(stored.length);
  }
  const base =
    template === undefined ? defaultRole() : render(template, "role");
  const roleAppend = render(definition?.promptAppend ?? "", "role");
  let categoryText = input.budgetedContext;
  let categoryAppend = "";
  if (group && categoryText === undefined) {
    const original = category?.prompt ?? category?.originalPrompt;
    categoryText =
      original === undefined ? builtinCategory() : render(original, "category");
    categoryAppend = render(category?.promptAppend ?? "", "category");
    if (promptBudget) {
      categoryText =
        api.buildSystemContentWithTokenLimit(
          {
            skillContent: promptBudget.skills,
            categoryPromptAppend: [categoryText, categoryAppend]
              .filter(Boolean)
              .join("\n\n"),
          },
          category?.maxPromptTokens ?? promptBudget.limit,
        ) ?? "";
      categoryAppend = "";
    }
  }
  // The native Junior builder normally appends the category before any suffix.
  const junior = role === "sisyphus-junior" && template === undefined;
  return {
    base: junior ? [base, categoryText].filter(Boolean).join("\n\n") : base,
    roleAppend,
    categoryAppend,
    categoryText: junior ? "" : categoryText,
  };
}
