import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";

// Only these fields and explicitly configured var.* values are public to prompts.
export const promptFields = {
  "omo.default": "当前角色或分类的完整内置提示词",
  "omo.modelCore": "通用基础指令，包含当前模型与运行环境信息",
  "omo.coreRef": "OmO 通用基础指令及当前运行环境的引用标识",
  "system.workstation":
    "DSH 宿主的操作系统、架构、处理器及可用的显卡和终端信息",
  "omo.environment": "OmO 时区与区域信息",
  "model.provider": "模型提供商标识",
  "model.id": "当前模型标识",
  "model.full": "提供商 / 模型",
  "model.preset": "通用提示词预设名 universal",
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

// Digests of the four distinct, variable-normalized default frames in the old
// editor. Matching a whole frame lets an edited role keep its own prose without
// carrying the vendor instruction set. Never rewrite a customized core.
const previousFrames = new Set([
  "d563fea5c31766f968e03258c5bd9f6eb8f2ff2c49b250c22b44411902babb42",
  "b985871dbfecaf750f4ae7ecba820d998d1e89d97e6c62b6fdd78b5a1aeafa0e",
  "b66326a3eb1808fa28f4a8cb39e91f0a3e22f79b62c39b6c4efa739d644641f0",
  "c1d01fc7950d1873e5d4b0ea3c37b439c56e03ac10a8eac875ada2cac2f17f10",
]);

export function isDefaultCore(core: string, preview: string) {
  if (!core || !preview) return false;
  const normalized = core.replaceAll("\r\n", "\n");
  const body = normalized.includes("{{") ? normalized : coreTemplate(normalized);
  return (
    body === coreTemplate(preview) || previousFrames.has(bytesToHex(sha256(body)))
  );
}

// Expand old templates for editing without rewriting stored settings.
export function replacePreviewCore(text: string, preview: string) {
  const core = modelCore(preview);
  if (!core) return text;
  const expanded = coreTemplate(core);
  const old = modelCore(text);
  if (isDefaultCore(old, core))
    return expanded + text.slice(old.length);
  return text.replace(/(?<!\\)\{\{\s*omo\.modelCore\s*\}\}/g, () => expanded);
}
export function roleTemplate(role: string, preview: string) {
  const body = coreTemplate(preview);
  return hasDefaultEnvironment(role) && !body.includes("<omo-env>")
    ? body + "\n\n{{omo.environment}}"
    : body;
}
