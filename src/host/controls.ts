import type {
  Definition,
  ModelCandidate,
  ModelSelection,
  Settings,
} from "../config.ts";
import { activeCategory } from "../config.ts";
import { modelKey } from "./routing.ts";
import type { LlmCallConfig } from "@deepseek-ai/dsh-llm";

// DSH reuses the last logged call controls on the next step. A scope that
// modifies a control must recover the original proposal on role change or OFF.
const keys = ["temperature", "maxTokens"] as const;
type Controls = Pick<ModelCandidate, (typeof keys)[number]>;
interface Previous {
  before: number | undefined;
  assigned: number;
}

export class RequestControls {
  private values = new Map<
    string,
    Partial<Record<(typeof keys)[number], Previous>>
  >();
  clear(id: string) {
    this.values.delete(id);
  }
  apply(id: string, seed: LlmCallConfig, desired?: Controls): LlmCallConfig {
    const result = { ...seed };
    const previous = this.values.get(id) ?? {};
    this.clear(id);
    for (const key of keys) {
      const prior = previous[key];
      if (prior && seed[key] === prior.assigned) {
        if (prior.before === undefined) delete result[key];
        else result[key] = prior.before;
      }
      const value = desired?.[key];
      if (value === undefined) continue;
      const state = this.values.get(id) ?? {};
      state[key] = { before: result[key], assigned: value };
      this.values.set(id, state);
      result[key] = value;
    }
    return result;
  }
}

export function nativeModel(model: ModelSelection): ModelSelection {
  return {
    provider: model.provider,
    model: model.model,
    reasoningEffort: model.reasoningEffort,
  };
}
export function allowedProvider(s: Settings, provider: string, child: boolean) {
  return (
    !s.disabledProviders?.includes(provider) &&
    (!child ||
      s.allowedTaskProviders == null ||
      s.allowedTaskProviders.includes(provider))
  );
}
export function roleDefinition(
  s: Settings,
  role: string,
  category?: string,
): Definition {
  const agent = s.roles[role] ?? {};
  const id = category ?? agent.category;
  if (!id) return agent;
  if (!activeCategory(s, id)) throw Error("不可用的角色分类: " + id);
  const group = s.categories[id] ?? {};
  const [override, defaults] = category ? [group, agent] : [agent, group];
  const explicit = !!(override.model || override.models?.length);
  return {
    ...agent,
    category: id,
    model: explicit ? override.model : defaults.model,
    models: explicit ? override.models : defaults.models,
    fallbackModels: override.fallbackModels?.length
      ? override.fallbackModels
      : defaults.fallbackModels,
    distribution: explicit ? override.distribution : defaults.distribution,
    temperature: override.temperature ?? defaults.temperature,
    maxTokens: override.maxTokens ?? defaults.maxTokens,
    maxPromptTokens: group.maxPromptTokens,
    disabledTools: [
      ...new Set([
        ...(agent.disabledTools ?? []),
        ...(group.disabledTools ?? []),
      ]),
    ],
    skills: [...new Set([...(agent.skills ?? []), ...(group.skills ?? [])])],
  };
}
export function selectControls(
  def: Definition,
  selection: ModelSelection,
): Controls {
  const route = [...(def.models ?? []), ...(def.fallbackModels ?? [])].find(
    (item) => modelKey(item) === modelKey(selection),
  );
  return {
    temperature: route?.temperature ?? def.temperature,
    maxTokens: route?.maxTokens ?? def.maxTokens,
  };
}
