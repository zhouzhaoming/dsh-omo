export interface BackgroundSettings {
  staleTimeoutMs?: number;
  messageStalenessTimeoutMs?: number;
  sessionGoneTimeoutMs?: number;
  taskTtlMs?: number;
  taskCleanupDelayMs?: number;
}
export interface ModelSelection {
  provider: string;
  model: string;
  reasoningEffort?: string;
}
export interface ModelCandidate extends ModelSelection {
  temperature?: number;
  maxTokens?: number;
}
export type PermissionAction = "allow" | "ask" | "deny";
export type Permissions = Record<
  string,
  PermissionAction | Record<string, PermissionAction>
>;
type RoleMode = "primary" | "subagent" | "all";
export interface Definition {
  mode?: RoleMode;
  color?: string;
  unstableAgent?: boolean;
  permission?: Permissions;
  name?: string;
  description?: string;
  model?: ModelSelection | null;
  prompt?: string;
  originalPrompt?: string;
  originalPromptZh?: string;
  disabled?: boolean;
  promptAppend?: string;
  disabledTools?: string[];
  skills?: string[];
  fallbackModels?: ModelCandidate[];
  models?: ModelCandidate[];
  distribution?: "sequential" | "roundRobin";
  ultraworkModel?: ModelSelection | null;
  compaction?: ModelSelection | null;
  maxTokens?: number;
  temperature?: number;
  maxPromptTokens?: number;
  category?: string;
  allowNonGptModel?: boolean;
}
export interface MonitorSettings {
  enabled?: boolean;
  liveModeEnabled?: boolean;
  allowedCommands?: string[] | null;
  maxMonitorsPerSession?: number;
  maxRuntimeMs?: number;
  batchMaxLines?: number;
  batchMaxBytes?: number;
  flushIntervalMs?: number;
  ringMaxLines?: number;
  lineMaxBytes?: number;
  patternMaxLength?: number;
}
export interface SkillMcpBinding {
  server?: string;
  promptTool?: string;
  cdpServers?: Record<string, string>;
}
export interface SkillDefinition {
  mcp?: Record<string, SkillMcpBinding>;
  description?: string;
  template?: string;
  agent?: string;
  subtask?: boolean;
  model?: ModelSelection;
  argumentHint?: string;
  license?: string;
  compatibility?: string;
  metadata?: Record<string, unknown>;
  allowedTools?: string[];
  disabled?: boolean;
}
export interface GatewaySettings {
  enabled?: boolean;
  hooks?: Record<
    string,
    { enabled?: boolean; gateway: string; instruction: string }
  >;
  gateways?: Record<
    string,
    {
      type?: "http" | "command";
      url?: string;
      method?: string;
      headers?: Record<string, string>;
      command?: string[];
      timeout?: number;
    }
  >;
}
export interface PruningSettings {
  enabled?: boolean;
  notification?: "off" | "minimal" | "detailed";
  protectedTools?: string[];
  turnProtection?: { enabled?: boolean; turns?: number } | null;
  strategies?: { deduplication?: { enabled?: boolean } };
}
export interface Settings {
  promptVariables?: Record<string, string>;
  disableOmoEnv?: boolean;
  modelFallbackTitle?: boolean;
  maxTools?: number;
  goalTools?: boolean;
  dynamicContextPruning?: PruningSettings;
  truncateAllToolOutputs?: boolean;
  aggressiveTruncation?: boolean;
  babysittingTimeoutMs?: number;
  extendedSessionTools?: boolean;
  commentChecker?: { customPrompt?: string; enabled?: boolean };
  backgroundTask?: BackgroundSettings;
  syncPollTimeoutMs?: number;
  openClaw?: GatewaySettings;
  taskSystem?: boolean;
  hashlineEdit?: boolean;
  planning?: {
    enabled?: boolean;
    replacePlan?: boolean;
    tdd?: boolean;
  };
  skillDefinitions?: Record<string, SkillDefinition>;
  enabledSkills?: string[];
  teamMode?: {
    enabled?: boolean;
    maxMembers?: number;
    maxMessagesPerRun?: number;
    maxWallClockMinutes?: number;
    maxMemberTurns?: number;
    messagePayloadMaxBytes?: number;
    recipientUnreadMaxBytes?: number;
    teams?: Array<{
      scope?: "project" | "user";
      name: string;
      description?: string;
      members: Array<{
        name: string;
        category?: string;
        subagentType?: string;
        prompt?: string;
        loadSkills?: string[];
      }>;
    }>;
  };
  monitor?: MonitorSettings;
  circuitBreaker?: {
    enabled?: boolean;
    maxToolCalls?: number;
    consecutiveThreshold?: number;
  };
  gitMaster?: {
    commitFooter?: boolean | string;
    includeCoAuthoredBy?: boolean;
    gitEnvPrefix?: string;
  };
  websearch?: { provider?: "exa" | "tavily" };
  playwrightMcpCli?: string;
  playwrightMcpArgs?: string[];
  browserProvider?: "playwright" | "playwright-cli" | "dev-browser";
  roles: Record<string, Definition>;
  categories: Record<string, Definition>;
  keywords: string[];
  auto: boolean;
  goal: boolean;
  goalPrompt?: string;
  disabledSkills?: string[];
  disabledCommands?: string[];
  disabledTools?: string[];
  disabledHooks?: string[];
  defaultRole?: string;
  runtimeFallback?: boolean;
  modelFallback?: boolean;
  fallbackTimeoutSeconds?: number;
  firstPromptTimeoutSeconds?: number;
  notifyOnFallback?: boolean;
  retryStatuses?: number[];
  maxFallbackAttempts?: number;
  fallbackCooldownSeconds?: number;
  restorePrimaryAfterCooldown?: boolean;
  disabledProviders?: string[];
  disabledMcps?: string[];
  agentOrder?: string[];
  allowedTaskProviders?: string[] | null;
  maxGoalRounds?: number;
  disabledKeywords?: string[];
  enabledExpansions?: string[];
}
interface VolatileValue<T> {
  get(): T;
}
export type LiveSettings = {
  [K in keyof Settings]: VolatileValue<Settings[K]>;
};

export const MAIN_ROLES = [
  "sisyphus",
  "hephaestus",
  "prometheus",
  "atlas",
] as const;
export const AUX_ROLES = [
  "oracle",
  "explore",
  "librarian",
  "multimodal-looker",
  "metis",
  "momus",
  "sisyphus-junior",
] as const;
export const ROLE_IDS = [...MAIN_ROLES, ...AUX_ROLES];
export const CATEGORY_IDS = [
  "visual-engineering",
  "ultrabrain",
  "deep",
  "artistry",
  "quick",
  "unspecified-low",
  "unspecified-high",
  "writing",
] as const;
export const LABELS: Record<string, string> = {
  sisyphus: "Sisyphus",
  hephaestus: "Hephaestus",
  prometheus: "Prometheus",
  atlas: "Atlas",
  oracle: "Oracle",
  explore: "Explore",
  librarian: "Librarian",
  "multimodal-looker": "Multimodal-Looker",
  metis: "Metis",
  momus: "Momus",
  "sisyphus-junior": "Sisyphus-Junior",
  "visual-engineering": "Visual Engineering",
  ultrabrain: "Ultrabrain",
  deep: "Deep",
  artistry: "Artistry",
  quick: "Quick",
  "unspecified-low": "Unspecified Low",
  "unspecified-high": "Unspecified High",
  writing: "Writing",
};
export const ROLE_DESCRIPTIONS: Record<string, string> = {
  sisyphus: "统筹任务、委派与执行",
  hephaestus: "深度自主工程执行",
  prometheus: "战略规划",
  atlas: "执行本会话已批准的 DSH 计划",
  oracle: "只读架构咨询",
  explore: "代码库探索",
  librarian: "外部资料及源码查询",
  "multimodal-looker": "图像与文档分析",
  metis: "规划前评估",
  momus: "计划审查",
  "sisyphus-junior": "类别任务执行",
};
const BUILTIN_IDS = new Set<string>(ROLE_IDS);
const MAIN_IDS = new Set<string>(MAIN_ROLES);
export function isMainRole(id: string): boolean {
  return MAIN_IDS.has(id);
}
export function isBuiltinRole(id: string): boolean {
  return BUILTIN_IDS.has(id);
}
export function isCategory(id: string): boolean {
  return (CATEGORY_IDS as readonly string[]).includes(id);
}
export function validId(id: string): boolean {
  return (
    /^[a-z][a-z0-9-]{0,31}$/.test(id) &&
    id !== "lead" &&
    id !== "off" &&
    id !== "constructor" &&
    id !== "prototype"
  );
}
export function roleIds(settings: Settings): string[] {
  const ids = [
    ...ROLE_IDS,
    ...Object.keys(settings.roles).filter(
      (id) => validId(id) && !isBuiltinRole(id),
    ),
  ];
  const first = settings.agentOrder?.filter((id) => ids.includes(id)) ?? [];
  return [...new Set([...first, ...ids])];
}
export function categoryIds(settings: Settings): string[] {
  return [
    ...CATEGORY_IDS,
    ...Object.keys(settings.categories).filter(
      (id) => validId(id) && !isCategory(id),
    ),
  ];
}
export function activeRole(settings: Settings, id: string): boolean {
  if (id === "prometheus" && settings.planning?.enabled === false) return false;
  return roleIds(settings).includes(id) && !settings.roles[id]?.disabled;
}
// Preserve the original four primary entries until explicitly overridden.
// Named team positions and the upstream "plan" alias are opt-in exceptions
// for unconfigured built-ins only. An explicit primary-only role wins.
export function roleMode(s: Settings, id: string): RoleMode {
  return s.roles[id]?.mode ?? (isMainRole(id) ? "primary" : "subagent");
}
export function primaryRole(s: Settings, id: string): boolean {
  return id !== "status" && activeRole(s, id) && roleMode(s, id) !== "subagent";
}
export function auxiliaryRole(s: Settings, id: string, named = false): boolean {
  return (
    activeRole(s, id) &&
    (named ? s.roles[id]?.mode !== "primary" : roleMode(s, id) !== "primary")
  );
}
export function canUseRole(
  s: Settings,
  record: {
    role: string;
    parent?: string;
    teamMember?: boolean;
    planAlias?: boolean;
  },
) {
  if (!record.parent) return primaryRole(s, record.role);
  if (record.planAlias) return record.role === "prometheus" && planAlias(s);
  return auxiliaryRole(s, record.role, record.teamMember);
}
export function planAlias(settings: Settings) {
  // A user-defined "plan" role owns its name, even while disabled.
  return (
    !Object.hasOwn(settings.roles, "plan") &&
    settings.planning?.replacePlan !== false &&
    auxiliaryRole(settings, "prometheus", true)
  );
}
export function auxiliaryRoles(settings: Settings) {
  const choices = roleIds(settings).filter((id) => auxiliaryRole(settings, id));
  if (planAlias(settings)) choices.push("plan");
  return choices;
}
export function activeCategory(settings: Settings, id: string): boolean {
  return (
    categoryIds(settings).includes(id) && !settings.categories[id]?.disabled
  );
}
// @writer is an input shortcut, never an additional model-facing role.
// Even a disabled custom role owns its name.
export function writerShortcut(s: Settings) {
  return (
    !Object.hasOwn(s.roles, "writer") &&
    activeCategory(s, "writing") &&
    auxiliaryRole(s, "sisyphus-junior")
  );
}
export function resolveDelegation(
  settings: Settings,
  role?: string,
  category?: string,
) {
  if (!!role === !!category)
    throw new Error("Specify exactly one enabled auxiliary role or category.");
  if (category) {
    if (
      !activeCategory(settings, category) ||
      !auxiliaryRole(settings, "sisyphus-junior")
    )
      throw new Error(`Unknown or disabled category: ${category}`);
    return {
      role: "sisyphus-junior",
      category,
      model:
        settings.categories[category]?.model ??
        settings.roles["sisyphus-junior"]?.model,
    };
  }
  const id = role!;
  if (id === "plan" && planAlias(settings))
    return {
      role: "prometheus",
      category: undefined,
      model: settings.roles.prometheus?.model,
      planAlias: true,
    };
  if (!auxiliaryRole(settings, id))
    throw new Error(`Unknown, disabled or non-auxiliary role: ${id}`);
  return { role: id, category: undefined, model: settings.roles[id]?.model };
}
