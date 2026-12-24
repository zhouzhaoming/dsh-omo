// Only these fields and explicitly configured var.* values are public to prompts.
export const promptFields = {
  "omo.default": "当前角色或分类的完整内置提示词",
  "omo.modelCore": "随模型变化的整段基础指令",
  "omo.coreRef": "OmO 按模型、工具和角色生成的基础指令引用标识",
  "system.workstation":
    "DSH 宿主的操作系统、架构、处理器及可用的显卡和终端信息",
  "omo.environment": "OmO 时区与区域信息",
  "model.provider": "模型提供商标识",
  "model.id": "当前模型标识",
  "model.full": "提供商 / 模型",
  "model.preset": "OmO 提示词预设名",
  "model.reasoningEffort": "当前推理等级",
  "role.id": "智能体标识",
  "role.name": "智能体显示名称",
  "category.id": "分类标识",
  "category.name": "分类显示名称",
  "workspace.cwd": "当前会话工作目录",
  "system.platform": "宿主系统平台",
  "system.arch": "宿主处理器架构",
  "system.locale": "宿主区域设置",
  "system.timezone": "宿主时区",
};
export type PromptField = keyof typeof promptFields;
export type PromptValues = Record<PromptField, string>;

export function variableKey(key: string) {
  return (
    /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key) &&
    !["constructor", "prototype", "__proto__"].includes(key)
  );
}

// A single pass keeps literal braces, dollar signs and backslashes in inserted
// text intact. Never evaluate a path or re-interpret text returned by a lookup.
export function renderTemplate(
  text: string,
  values: PromptValues,
  variables?: Record<string, string>,
) {
  return text.replace(
    /\\?\{\{\s*([a-z]+)\.([a-zA-Z][\w-]*)\s*\}\}/g,
    (match, group: string, key: string) => {
      if (match.startsWith("\\")) return match.slice(1);
      if (group === "var")
        return variables && variableKey(key) && Object.hasOwn(variables, key)
          ? variables[key]
          : match;
      const field = (group + "." + key) as PromptField;
      return Object.hasOwn(promptFields, field) ? values[field] : match;
    },
  );
}

export function modelCore(prompt: string) {
  return (
    /^<omo-model-core ref="(?:[a-f0-9]+|\{\{omo\.coreRef\}\})">[\s\S]*?<\/omo-model-core>/.exec(
      prompt,
    )?.[0] ?? ""
  );
}
export function hasDefaultEnvironment(role: string) {
  return ["sisyphus", "hephaestus", "librarian"].includes(role);
}

const modelJson =
  '{"provider":"{{model.provider}}","id":"{{model.id}}","preset":"{{model.preset}}"}';
export const modelLine = "Model: " + modelJson;
// Strip build-machine facts from both language resources before packaging.
export function coreTemplate(prompt: string) {
  const core = modelCore(prompt);
  if (!core) return prompt;
  return (
    core
      .replace(/ref="[a-f0-9]+"/, 'ref="{{omo.coreRef}}"')
      .replace(
        /<workstation>[\s\S]*?<\/workstation>/,
        "<workstation>\n{{system.workstation}}\n</workstation>",
      )
      .replace(/^(Model: |模型：)\{"provider":.*\}$/m, "$1" + modelJson) +
    prompt.slice(core.length)
  );
}

// Expand old templates for editing without rewriting stored settings.
export function replacePreviewCore(text: string, preview: string) {
  const core = modelCore(preview);
  if (!core) return text;
  const expanded = coreTemplate(core);
  const old = modelCore(text);
  if (old && !old.includes("{{") && coreTemplate(old) === expanded)
    return expanded + text.slice(old.length);
  return text.replace(/(?<!\\)\{\{\s*omo\.modelCore\s*\}\}/g, () => expanded);
}
export function roleTemplate(role: string, preview: string) {
  const body = coreTemplate(preview);
  return hasDefaultEnvironment(role) && !body.includes("<omo-env>")
    ? body + "\n\n{{omo.environment}}"
    : body;
}

export function previewModel(role: string) {
  return role === "hephaestus" ? "openai/gpt-5.5" : "deepseek/deepseek-v4-pro";
}
