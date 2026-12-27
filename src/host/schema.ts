import Schema from "@deepseek-ai/schemastery";
import { defaultProtectedTools } from "./pruning.ts";
const selection = {
  provider: Schema.string().min(1).required(),
  model: Schema.string().min(1).required(),
  reasoningEffort: Schema.string(),
};
const model = Schema.object(selection);
const candidate = Schema.object({
  ...selection,
  temperature: Schema.number().min(0).max(2),
  maxTokens: Schema.number().min(1).step(1),
});
const permissionAction = Schema.union(["ask", "allow", "deny"]);
const sharedFields = {
  unstableAgent: Schema.boolean(),
  permission: Schema.dict(
    Schema.union([permissionAction, Schema.dict(permissionAction)]),
  ),
  name: Schema.string(),
  description: Schema.string(),
  model: Schema.union([Schema.const(null), model]).default(null),
  prompt: Schema.string(),
  originalPrompt: Schema.string(),
  originalPromptZh: Schema.string(),
  disabled: Schema.boolean(),
  promptAppend: Schema.string(),
  disabledTools: Schema.array(Schema.string()),
  skills: Schema.array(Schema.string()),
  models: Schema.array(candidate),
  fallbackModels: Schema.array(candidate),
  distribution: Schema.union(["sequential", "roundRobin"]).default(
    "sequential",
  ),
  ultraworkModel: Schema.union([Schema.const(null), model]).default(null),
  compaction: Schema.union([Schema.const(null), model]).default(null),
  maxTokens: Schema.number().min(1).step(1),
  temperature: Schema.number().min(0).max(2),
  maxPromptTokens: Schema.number().min(1).step(1),
  category: Schema.string(),
  allowNonGptModel: Schema.boolean(),
};
const role = Schema.object({
  ...sharedFields,
  mode: Schema.union(["subagent", "primary", "all"]),
  color: Schema.string().pattern(/^#[0-9A-Fa-f]{6}$/),
});
export const Config = Schema.object({
  promptVariables: Schema.dict(Schema.string()).default({}).volatile(),
  disableOmoEnv: Schema.boolean().default(false).volatile(),
  modelFallbackTitle: Schema.boolean().default(false).volatile(),
  maxTools: Schema.number().min(1).step(1).volatile(),
  goalTools: Schema.boolean().default(true).volatile(),
  dynamicContextPruning: Schema.object({
    enabled: Schema.boolean().default(false),
    notification: Schema.union(["off", "minimal", "detailed"]).default(
      "detailed",
    ),
    protectedTools: Schema.array(Schema.string()).default(
      defaultProtectedTools,
    ),
    turnProtection: Schema.union([
      Schema.const(null),
      Schema.object({
        enabled: Schema.boolean().default(true),
        turns: Schema.number().step(1).min(1).max(10).default(3),
      }),
    ]).default(null),
    strategies: Schema.object({
      deduplication: Schema.object({ enabled: Schema.boolean().default(true) }),
    }),
  }).volatile(),
  truncateAllToolOutputs: Schema.boolean().default(false).volatile(),
  aggressiveTruncation: Schema.boolean().default(false).volatile(),
  extendedSessionTools: Schema.boolean().default(false).volatile(),
  commentChecker: Schema.object({
    enabled: Schema.boolean().default(false),
    customPrompt: Schema.string().max(8192),
  }).volatile(),
  backgroundTask: Schema.object({
    staleTimeoutMs: Schema.number().min(60000).step(1),
    messageStalenessTimeoutMs: Schema.number().min(60000).step(1),
    sessionGoneTimeoutMs: Schema.number().min(10000).step(1),
    taskTtlMs: Schema.number().min(300000).step(1),
    taskCleanupDelayMs: Schema.number().min(60000).step(1),
  }).volatile(),
  babysittingTimeoutMs: Schema.number()
    .min(0)
    .step(1)
    .default(120000)
    .volatile(),
  syncPollTimeoutMs: Schema.number()
    .min(60000)
    .max(2147483647)
    .step(1)
    .default(1800000)
    .volatile(),
  openClaw: Schema.object({
    enabled: Schema.boolean().default(false),
    hooks: Schema.dict(
      Schema.object({
        enabled: Schema.boolean().default(true),
        gateway: Schema.string().min(1).required(),
        instruction: Schema.string().required(),
      }),
    ).default({}),
    gateways: Schema.dict(
      Schema.object({
        type: Schema.union(["http", "command"]).default("http"),
        url: Schema.string(),
        method: Schema.union(["POST", "PUT", "PATCH"]).default("POST"),
        headers: Schema.dict(Schema.string()).default({}),
        command: Schema.array(Schema.string()).max(128),
        timeout: Schema.number().min(100).max(300000).step(1),
      }),
    ).default({}),
  }).volatile(),
  taskSystem: Schema.boolean().default(false).volatile(),
  hashlineEdit: Schema.boolean().default(false).volatile(),
  planning: Schema.object({
    enabled: Schema.boolean().default(true),
    replacePlan: Schema.boolean().default(true),
    tdd: Schema.boolean().default(true),
  }).volatile(),
  teamMode: Schema.object({
    enabled: Schema.boolean().default(false),
    maxMembers: Schema.number().min(1).max(8).step(1).default(8),
    maxMessagesPerRun: Schema.number().min(1).step(1).default(10000),
    maxWallClockMinutes: Schema.number().min(1).step(1).default(120),
    maxMemberTurns: Schema.number().min(1).step(1).default(500),
    messagePayloadMaxBytes: Schema.number().min(1024).step(1).default(32768),
    recipientUnreadMaxBytes: Schema.number().min(1024).step(1).default(262144),
    teams: Schema.array(
      Schema.object({
        scope: Schema.union(["project", "user"]).default("user"),
        name: Schema.string().min(1).required(),
        description: Schema.string(),
        members: Schema.array(
          Schema.object({
            name: Schema.string().min(1).required(),
            category: Schema.string(),
            subagentType: Schema.string(),
            prompt: Schema.string(),
            loadSkills: Schema.array(Schema.string()),
          }),
        ).required(),
      }),
    ).default([]),
  }).volatile(),
  monitor: Schema.object({
    enabled: Schema.boolean().default(false),
    liveModeEnabled: Schema.boolean().default(false),
    allowedCommands: Schema.union([
      Schema.const(null),
      Schema.array(Schema.string().min(1)),
    ]).default(null),
    maxMonitorsPerSession: Schema.number().min(1).max(16).step(1).default(3),
    maxRuntimeMs: Schema.number()
      .min(1000)
      .max(2147483647)
      .step(1)
      .default(1800000),
    batchMaxLines: Schema.number().min(1).step(1).default(50),
    batchMaxBytes: Schema.number().min(1024).step(1).default(16384),
    flushIntervalMs: Schema.number()
      .min(250)
      .max(2147483647)
      .step(1)
      .default(1000),
    ringMaxLines: Schema.number().min(1).step(1).default(1000),
    lineMaxBytes: Schema.number().min(256).step(1).default(8192),
    patternMaxLength: Schema.number().min(1).step(1).default(512),
  }).volatile(),
  circuitBreaker: Schema.object({
    enabled: Schema.boolean(),
    maxToolCalls: Schema.number().min(10).step(1),
    consecutiveThreshold: Schema.number().min(5).step(1),
  }).volatile(),
  gitMaster: Schema.object({
    commitFooter: Schema.union([Schema.boolean(), Schema.string()]),
    includeCoAuthoredBy: Schema.boolean(),
    gitEnvPrefix: Schema.string().pattern(
      /^(?:[A-Za-z_][A-Za-z0-9_]*=[A-Za-z0-9_-]*(?: [A-Za-z_][A-Za-z0-9_]*=[A-Za-z0-9_-]*)*)?$/,
    ),
  }).volatile(),
  websearch: Schema.object({
    provider: Schema.union(["exa", "tavily"]).default("exa"),
  }).volatile(),
  playwrightMcpCli: Schema.string().volatile(),
  playwrightMcpArgs: Schema.array(Schema.string()).max(64).volatile(),
  browserProvider: Schema.union([
    "playwright",
    "playwright-cli",
    "dev-browser",
  ]).volatile(),
  roles: Schema.dict(role).default({}).volatile(),
  categories: Schema.dict(Schema.object(sharedFields)).default({}).volatile(),
  keywords: Schema.array(Schema.string())
    .default(["ulw", "ultrawork"])
    .volatile(),
  auto: Schema.boolean().default(false).volatile(),
  goal: Schema.boolean().default(true).volatile(),
  goalPrompt: Schema.string().volatile(),
  defaultRole: Schema.union([
    "sisyphus",
    "hephaestus",
    "prometheus",
    "atlas",
    "off",
  ])
    .default("sisyphus")
    .volatile(),
  disabledSkills: Schema.array(Schema.string()).default([]).volatile(),
  enabledSkills: Schema.array(Schema.string()).default([]).volatile(),
  skillDefinitions: Schema.dict(
    Schema.object({
      mcp: Schema.dict(
        Schema.object({
          server: Schema.string().pattern(/^[A-Za-z0-9_-]{1,32}$/),
          promptTool: Schema.string().min(1),
          cdpServers: Schema.dict(
            Schema.string().pattern(/^[A-Za-z0-9_-]{1,32}$/),
          ),
        }),
      ),
      description: Schema.string(),
      template: Schema.string().min(1),
      agent: Schema.string().min(1),
      subtask: Schema.boolean(),
      model: Schema.union([Schema.const(null), model]).default(null),
      argumentHint: Schema.string(),
      license: Schema.string(),
      compatibility: Schema.string(),
      metadata: Schema.dict(Schema.any()),
      allowedTools: Schema.union([
        Schema.const(null),
        Schema.array(Schema.string().min(1)),
      ]).default(null),
      disabled: Schema.boolean(),
    }),
  )
    .default({})
    .volatile(),
  disabledCommands: Schema.array(Schema.string()).default([]).volatile(),
  disabledHooks: Schema.array(Schema.string()).default([]).volatile(),
  disabledTools: Schema.array(Schema.string()).default([]).volatile(),
  disabledKeywords: Schema.array(Schema.string()).default([]).volatile(),
  enabledExpansions: Schema.union([Schema.const(null), Schema.array(Schema.string())])
    .default(null)
    .volatile(),
  runtimeFallback: Schema.boolean().default(false).volatile(),
  modelFallback: Schema.boolean().default(false).volatile(),
  fallbackTimeoutSeconds: Schema.number()
    .min(0)
    .max(2147483)
    .default(30)
    .volatile(),
  firstPromptTimeoutSeconds: Schema.number()
    .min(0)
    .max(2147483)
    .default(300)
    .volatile(),
  notifyOnFallback: Schema.boolean().default(true).volatile(),
  retryStatuses: Schema.array(Schema.number().min(400).max(599).step(1))
    .default([429, 500, 502, 503, 504])
    .volatile(),
  maxFallbackAttempts: Schema.number()
    .min(1)
    .max(20)
    .step(1)
    .default(3)
    .volatile(),
  fallbackCooldownSeconds: Schema.number().min(0).default(60).volatile(),
  restorePrimaryAfterCooldown: Schema.boolean().default(true).volatile(),
  disabledProviders: Schema.array(Schema.string()).default([]).volatile(),
  disabledMcps: Schema.array(Schema.string()).default([]).volatile(),
  agentOrder: Schema.array(Schema.string()).max(64).default([]).volatile(),
  allowedTaskProviders: Schema.union([
    Schema.const(null),
    Schema.array(Schema.string()),
  ])
    .default(null)
    .volatile(),
  maxGoalRounds: Schema.number().min(1).step(1).volatile(),
});
