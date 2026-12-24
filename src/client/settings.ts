import {
  isCategory,
  ROLE_DESCRIPTIONS,
  isBuiltinRole,
  roleIds,
  categoryIds,
  validId,
  type ModelSelection,
  type Settings,
  type Definition,
} from "../config.ts";
import defaults from "../upstream/defaults.json" with { type: "json" };
import translations from "./originals.zh-CN.json" with { type: "json" };

export type Kind = "roles" | "categories";
export type Op =
  | { op: "set"; path: string[]; value: unknown }
  | { op: "unset"; path: string[] };

type Category = {
  prompt: string;
  gpt6?: string;
  gpt55?: string;
  description?: string;
};
const primaryDetails: Record<string, [string, string]> = {
  sisyphus: [
    "西西弗斯",
    "统筹复杂任务。先判断目标和依赖，再将能独立完成的工作交给合适的子代理，汇总结果并验证交付。适合需要同时检索、修改和测试的任务。",
  ],
  hephaestus: [
    "赫淮斯托斯",
    "自主完成工程任务。先阅读代码、定位原因，再实施修改并运行检查。适合目标明确、需要深入排查的缺陷修复和跨文件重构。",
  ],
  prometheus: [
    "普罗米修斯",
    "制定实施计划。通过提问澄清范围，调查现有实现，列出依赖、执行步骤和验收条件。默认只写入计划文档，不直接修改业务代码。",
  ],
  atlas: [
    "阿特拉斯",
    "推进已有计划。按清单分派任务，跟踪进度并核对每项结果。适合接续长任务，或执行普罗米修斯已制定的计划。",
  ],
};
export function primaryInfo(id: string, item?: Definition) {
  const [name, detail] = primaryDetails[id] ?? [
    ROLE_DESCRIPTIONS[id] || "自定义主智能体",
    "按已配置的角色提示词、模型和权限处理本次对话。",
  ];
  const custom = item?.description?.trim();
  return {
    name,
    description: custom && custom !== ROLE_DESCRIPTIONS[id] ? custom : detail,
  };
}
const metadata: Record<string, [string, string]> = {
  "visual-engineering": [
    "视觉与前端工程",
    "适用于视觉设计、界面与交互、前端开发、样式、动画和设计系统。",
  ],
  ultrabrain: [
    "深度推理",
    "用于逻辑密集、难度很高的问题。给出明确目标，让智能体自行推导解决步骤。",
  ],
  deep: [
    "深度工作",
    "先追踪现有机制再修改，适合一个目标、一项交付。多个独立目标可拆开并行处理。",
  ],
  artistry: [
    "创意与艺术",
    "用新颖的思路和非常规方法解决复杂问题，探索常见方案之外的可能性。",
  ],
  quick: ["快速响应", "适合单个文件的小改动、纠正错别字和其他简单修改。"],
  "unspecified-low": ["通用低配", "用于不属于其他分类、工作量较小的任务。"],
  "unspecified-high": [
    "通用高配",
    "用于不属于其他分类、工作量较大或难度较高的任务。",
  ],
  writing: ["写作", "适用于文档编写、文章创作和技术写作。"],
};
const english = defaults.categories as Record<string, Category>;
const chinese = translations.categories as Record<string, Category>;
export function categoryInfo(id: string, item?: Definition) {
  const [name, description] = metadata[id] ?? [
    item?.name?.trim() && item.name.trim() !== id
      ? item.name.trim()
      : "自定义分类",
    "",
  ];
  const custom = item?.description?.trim();
  return {
    name,
    description:
      custom && custom !== english[id]?.description ? custom : description,
  };
}
export function promptPair(
  kind: Kind,
  id: string,
  item?: Definition,
  model?: ModelSelection | null,
) {
  const key = (model?.model.split("/").at(-1) ?? "").toLowerCase();
  const variant = key.includes("gpt-6")
    ? "gpt6"
    : /gpt-5[.-][56]/.test(key)
      ? "gpt55"
      : "prompt";
  const original =
    kind === "roles"
      ? (defaults.roles as Record<string, string>)[id]
      : (english[id]?.[variant] ?? english[id]?.prompt);
  const translated =
    kind === "roles"
      ? (translations.roles as Record<string, string>)[id]
      : (chinese[id]?.[variant] ?? chinese[id]?.prompt);
  const source = item?.originalPrompt ?? original ?? "";
  // A separately supplied original may differ from the built-in prompt. Never pair it with an unrelated translation.
  const zh =
    source === original
      ? translated
      : item?.originalPromptZh?.trim() ||
        (/[\u4e00-\u9fff]/.test(source) ? source : undefined);
  return { source, zh };
}
export function defaultsFor(
  s: Settings,
  kind: Kind,
  id: string,
  item = s[kind][id],
) {
  return promptPair(
    kind,
    id,
    item,
    item?.model ?? s.roles["sisyphus-junior"]?.model,
  );
}
export function custom(kind: Kind, id: string) {
  return (
    validId(id) && !(kind === "roles" ? isBuiltinRole(id) : isCategory(id))
  );
}
export function removeItem(s: Settings, kind: Kind, id: string): Op[] {
  if (!custom(kind, id) || !Object.hasOwn(s[kind], id))
    throw Error("只能删除已有的自定义项。");
  const ops: Op[] = [{ op: "unset", path: [kind, id] }];
  if (kind === "roles" && s.agentOrder?.includes(id))
    ops.push({
      op: "set",
      path: ["agentOrder"],
      value: s.agentOrder.filter((key) => key !== id),
    });
  return ops;
}
// Explicit references must not silently change the route of an existing team or skill.
export function references(s: Settings, kind: Kind, id: string) {
  const attached: string[] = [];
  if (kind === "categories") {
    for (const [role, v] of Object.entries(s.roles))
      if (v.category === id) attached.push("智能体 " + role);
  } else {
    for (const [skill, v] of Object.entries(s.skillDefinitions ?? {}))
      if (v.agent === id) attached.push("技能 " + skill);
  }
  for (const t of s.teamMode?.teams ?? [])
    if (
      t.members.some(
        (m) => (kind === "categories" ? m.category : m.subagentType) === id,
      )
    )
      attached.push("团队 " + t.name);
  return attached;
}
export type Editor = {
  kind: Kind;
  id: string;
  creating: boolean;
  draft: Definition;
  revision: number;
};
export function itemChange(s: Settings, editor: Editor): Op {
  const { kind, id, creating, draft } = editor;
  const exists = (kind === "roles" ? roleIds(s) : categoryIds(s)).includes(id);
  if (!validId(id) || creating === exists)
    throw Error(
      creating
        ? "标识无效或已存在。请用小写字母开头，可包含数字和连字符，最多 32 个字符。"
        : "该条目已被删除，请重新载入。",
    );
  const value = { ...draft };
  if (creating) value.originalPrompt = draft.prompt ?? "";
  if (!value.name?.trim()) delete value.name;
  if (!value.originalPromptZh?.trim()) delete value.originalPromptZh;
  if (
    kind === "categories" &&
    isCategory(id) &&
    value.description === metadata[id][1]
  ) {
    if (s.categories[id]?.description === english[id]?.description)
      value.description = english[id]?.description;
    else delete value.description;
  }
  if (draft.prompt === defaultsFor(s, kind, id, value).source)
    delete value.prompt;
  return { op: "set", path: [kind, id], value };
}
