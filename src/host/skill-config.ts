import {
  activeRole,
  auxiliaryRole,
  primaryRole,
  type Settings,
  type SkillDefinition,
  type ModelSelection,
} from "../config.ts";
import { modelKey } from "./routing.ts";
interface Builtin {
  name: string;
  template: string;
  description: string;
  metadata?: Record<string, unknown>;
}
const validName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const browsers = ["playwright", "playwright-cli", "dev-browser"];
export function omoSkills(s: Settings, builtin: Builtin[]) {
  const entries = new Map(builtin.map((skill) => [skill.name, skill]));
  for (const [name, patch] of Object.entries(s.skillDefinitions ?? {})) {
    if (!validName.test(name)) continue;
    const base = entries.get(name);
    const template = patch.template ?? base?.template;
    if (!template?.trim()) continue;
    const description = [
      patch.description || base?.description || name,
      patch.argumentHint,
    ]
      .filter(Boolean)
      .join(" ");
    const metadata = {
      ...base?.metadata,
      ...patch.metadata,
      ...(patch.license ? { license: patch.license } : {}),
      ...(patch.compatibility ? { compatibility: patch.compatibility } : {}),
      ...(patch.argumentHint ? { argumentHint: patch.argumentHint } : {}),
      ...(patch.allowedTools
        ? { allowedTools: [...new Set(patch.allowedTools)] }
        : {}),
      ...(patch.agent ? { agent: patch.agent } : {}),
      ...(patch.model ? { model: patch.model } : {}),
      ...(patch.subtask !== undefined ? { subtask: patch.subtask } : {}),
    };
    entries.set(name, { name, template, description, metadata });
  }
  return [...entries.values()].filter(
    ({ name }) =>
      !s.disabledSkills?.includes(name) &&
      !s.skillDefinitions?.[name]?.disabled &&
      (!s.enabledSkills?.length || s.enabledSkills.includes(name)) &&
      (name !== "git-master" ||
        (!s.disabledSkills?.includes("git") &&
          !s.skillDefinitions?.git?.disabled)) &&
      (name !== "team-mode" || !!s.teamMode?.enabled) &&
      (!browsers.includes(name) ||
        (s.browserProvider ?? "playwright") === name),
  );
}
// DSH already recognizes inline /skill tokens. Keep its own skills intact.
// Only omit OMO injections that were quoted as examples or already expanded.
export function userSkillNames(text: string) {
  const names = new Set<string>();
  if (/<\/?auto-slash-command>/i.test(text)) return names;
  const body = text
    .replace(/(```|~~~)[\s\S]*?(?:\1|$)/g, " ")
    .replace(/`[^`\n]*`/g, " ");
  for (const match of body.matchAll(
    /(?:^|\s)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?=\s|$)/g,
  ))
    names.add(match[1]);
  return names;
}

export function skillGesture(text: string) {
  if (/<\/?auto-slash-command>/i.test(text)) return;
  const m = /^\s*\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\s+([\s\S]*))?$/.exec(text);
  return m ? { name: m[1], args: m[2] ?? "" } : undefined;
}
export function skillTarget(
  skill: SkillDefinition,
  current: string,
  s: Settings,
) {
  if (!skill.agent && !skill.subtask) return;
  if (!skill.agent || !activeRole(s, skill.agent))
    throw Error("OMO 技能需要明确指定已启用的角色。");
  if (
    auxiliaryRole(s, skill.agent) &&
    (skill.subtask || !primaryRole(s, skill.agent) || skill.agent !== current)
  )
    return skill.agent;
  if (skill.subtask) throw Error("子任务只能明确委派给已启用的辅助角色。");
  if (skill.agent !== current)
    throw Error("请先切换 OMO 主智能体至 " + skill.agent);
}
export function controlsForSkills(definitions: SkillDefinition[]) {
  let model: ModelSelection | undefined;
  let allowedTools: string[] | undefined;
  for (const def of definitions) {
    if (def.model) {
      if (model && modelKey(model) !== modelKey(def.model))
        throw Error("同一任务加载的技能绑定了不同的模型或推理等级。");
      model = def.model;
    }
    if (Array.isArray(def.allowedTools))
      allowedTools =
        allowedTools === undefined
          ? [...new Set(def.allowedTools)]
          : allowedTools.filter((n) => def.allowedTools!.includes(n));
  }
  return { model, allowedTools };
}
