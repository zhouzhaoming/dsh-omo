// @ts-nocheck
export { parseSkillMcpArguments } from "@omo-source/tools/skill-mcp/parse-skill-mcp-arguments";
export {
  SKILL_MCP_DESCRIPTION,
  BUILTIN_MCP_TOOL_HINTS,
} from "@omo-source/tools/skill-mcp/constants";
export {
  hasNewCommentsOnly,
  DEDUP_WINDOW_MS,
} from "@omo-source/hooks/comment-checker/cli-runner";
export { extractApplyPatchEdits } from "@oh-my-opencode/comment-checker-core/apply-patch-edits";
export { runCommentChecker } from "@oh-my-opencode/comment-checker-core/runner";
export { sendAndCloseStdin } from "@oh-my-opencode/comment-checker-core/stdin-delivery";
// The import alias is resolved to the pinned upstream source by scripts/build-upstream.mjs.
export {
  normalizeArgs as normalizeLookAt,
  validateArgs as validateLookAt,
} from "@omo-source/tools/look-at/look-at-arguments";
export { LOOK_AT_DESCRIPTION } from "@omo-source/tools/look-at/constants";
export {
  inferMimeTypeFromBase64,
  extractBase64Data,
} from "@omo-source/tools/look-at/mime-type-inference";
export { buildLookAtPrompt } from "@omo-source/tools/look-at/look-at-prompt";
export { calculateTargetBytesToRemove } from "@omo-source/hooks/anthropic-context-window-limit-recovery/target-token-truncation";
export { TRUNCATE_CONFIG } from "@omo-source/hooks/anthropic-context-window-limit-recovery/types";
export { parseAnthropicTokenLimitError } from "@omo-source/hooks/anthropic-context-window-limit-recovery/parser";
export { COMPACTION_CONTEXT_PROMPT } from "@omo-source/hooks/compaction-context-injector/compaction-context-prompt";
export { TaskHistory } from "@omo-source/features/background-agent/task-history";
export {
  checkAndInterruptStaleTasks,
  pruneStaleTasksAndNotifications,
} from "@omo-source/features/background-agent/task-poller";
export {
  POLLING_INTERVAL_MS,
  TASK_CLEANUP_DELAY_MS,
  DEFAULT_STALE_TIMEOUT_MS,
  DEFAULT_MESSAGE_STALENESS_TIMEOUT_MS,
  DEFAULT_SESSION_GONE_TIMEOUT_MS,
  TASK_TTL_MS,
} from "@omo-source/features/background-agent/constants";
export {
  PROJECT_MARKERS,
  EXCLUDED_DIRS,
  RULE_EXTENSIONS,
  GITHUB_INSTRUCTIONS_PATTERN,
  PROJECT_RULE_SUBDIRS,
} from "@oh-my-opencode/rules-engine/constants";
export { parseFrontmatter } from "@oh-my-opencode/utils/frontmatter";
export {
  createContentHash,
  shouldApplyRule,
} from "@oh-my-opencode/rules-engine/matcher";
export { sortCandidates } from "@oh-my-opencode/rules-engine/ordering";
export { getApplyPatchTargetPaths } from "@omo-source/hooks/rules-injector/apply-patch-paths";
export { appendInjectedRulesToOutput } from "@omo-source/hooks/rules-injector/injection-output";
export { computeLineHash } from "@oh-my-opencode/hashline-core/hash-computation";
export { parseLineRef } from "@oh-my-opencode/hashline-core/validation";
export { applyHashlineEditsWithReport } from "@oh-my-opencode/hashline-core/edit-operations";
export { normalizeHashlineEdits } from "@oh-my-opencode/hashline-core/normalize-edits";
export { HASHLINE_EDIT_DESCRIPTION } from "@omo-source/tools/hashline-edit/tool-description";
export { LineStream } from "@omo-source/features/monitor/line-stream";
export { createEnvContext } from "@omo-source/agents/env-context";
export { trimToolsToCap } from "@omo-source/plugin/tool-registry-trimming";
export {
  resolveGateway,
  validateGatewayUrl,
} from "@oh-my-opencode/openclaw-core/config";
export { interpolateInstruction } from "@oh-my-opencode/openclaw-core/dispatcher";
export { mapRawEventToOpenClawEvents } from "@oh-my-opencode/openclaw-core/runtime-dispatch";
export { buildTaskPrompt } from "@omo-source/tools/delegate-task/prompt-builder";
export { buildPlanAgentSystemPrepend } from "@omo-source/tools/delegate-task/constants";
export {
  BLOCKED_TOOLS as TASK_READERS,
  REPLACEMENT_MESSAGE as TASK_READER_MESSAGE,
} from "@omo-source/hooks/tasks-todowrite-disabler/constants";
export { TODOWRITE_DESCRIPTION } from "@omo-source/hooks/todo-description-override/description";
export { truncateLabel } from "@omo-source/hooks/question-label-truncator/hook";
export {
  NON_INTERACTIVE_ENV,
  SHELL_COMMAND_PATTERNS,
} from "@omo-source/hooks/non-interactive-env/constants";
export { buildEnvPrefix } from "@omo-source/shared/shell-env";
export {
  TeamSpecSchema,
  AGENT_ELIGIBILITY_REGISTRY,
} from "@oh-my-opencode/team-core/types";
export { normalizeTeamSpecInput } from "@oh-my-opencode/team-core/team-registry/team-spec-input-normalizer";
export { validateSpec as validateTeam } from "@oh-my-opencode/team-core/team-registry/validator";
export { buildTeamModeStatusContent } from "@omo-source/hooks/team-mode-status-injector/hook";
export { shouldRetryError } from "@oh-my-opencode/model-core/model-error-classifier";
export { MonitorRingBuffer } from "@omo-source/features/monitor/ring-buffer";
export { MonitorBatcher } from "@omo-source/features/monitor/batcher";
export { createMonitorFilter } from "@omo-source/features/monitor/filter";
export { formatMonitorBatch } from "@omo-source/features/monitor/envelope";
export { createMonitorStatusInjectorHook } from "@omo-source/hooks/monitor-status-injector/hook";
import { buildDefaultSisyphusPrompt } from "@omo-source/agents/sisyphus/default";
import { buildParallelDelegationSection } from "@omo-source/agents/dynamic-agent-prompt-builder";
export { detectThinkKeyword } from "@omo-source/hooks/think-mode/detector";
export { isAlreadyHighVariant } from "@omo-source/hooks/think-mode/switcher";
export {
  isSimpleFileReadCommand,
  WARNING_MESSAGE as FILE_READ_WARNING,
} from "@omo-source/hooks/bash-file-read-guard";
export {
  resolveCircuitBreakerSettings,
  recordToolCall,
  detectRepetitiveToolUse,
} from "@omo-source/features/background-agent/loop-detector";
export { injectGitMasterConfig } from "@oh-my-opencode/skills-loader-core/features/opencode-skill-loader/git-master-template-injection";
import { assertHephaestusSupportedModel } from "@omo-source/agents/hephaestus/model-support";
import { buildHephaestusPrompt } from "@omo-source/agents/hephaestus/gpt";
import {
  REFUSAL_IS_FINAL_RULE,
  withoutRefusalRule,
} from "@omo-source/agents/refusal-rule";
import { categorizeTools } from "@omo-source/agents/dynamic-agent-prompt-builder";
import { frameRole } from "./universal";
export { getNativePromptSource, resumedExpansion } from "./universal";
export { buildSystemContentWithTokenLimit } from "@omo-source/tools/delegate-task/token-limiter";
export { TARGET_TOOLS } from "@omo-source/hooks/agent-usage-reminder/constants";
export { buildRetryGuidance } from "@oh-my-opencode/delegate-core/retry-guidance";
export { detectDelegateTaskError } from "@oh-my-opencode/delegate-core/retry-patterns";
import { atlasPromptMetadata } from "@omo-source/agents/atlas/agent";
import { atlasStrategy, momusStrategy, planStrategy } from "../mode-prompts";
import {
  createOracleAgent,
  ORACLE_PROMPT_METADATA,
} from "@omo-source/agents/oracle";
import {
  createExploreAgent,
  EXPLORE_PROMPT_METADATA,
} from "@omo-source/agents/explore";
import {
  createLibrarianAgent,
  LIBRARIAN_PROMPT_METADATA,
} from "@omo-source/agents/librarian";
import {
  createMultimodalLookerAgent,
  MULTIMODAL_LOOKER_PROMPT_METADATA,
} from "@omo-source/agents/multimodal-looker";
import {
  createMetisAgent,
  metisPromptMetadata,
} from "@omo-source/agents/metis";
import {
  createMomusAgent,
  momusPromptMetadata,
} from "@omo-source/agents/momus";
import {
  buildSisyphusJuniorPrompt,
  createSisyphusJuniorAgentWithOverrides,
} from "@omo-source/agents/sisyphus-junior/agent";
import {
  CATEGORY_DESCRIPTIONS,
  CATEGORY_CALLER_GUIDANCE,
  CATEGORY_PROMPT_APPENDS,
} from "@omo-source/tools/delegate-task/builtin-categories";
import { detectKeywordsWithType } from "@omo-source/hooks/keyword-detector/detector";
export {
  EDIT_ERROR_PATTERNS,
  EDIT_ERROR_REMINDER,
} from "@omo-source/hooks/edit-error-recovery/hook";
export {
  JSON_ERROR_PATTERNS,
  JSON_ERROR_REMINDER,
  JSON_ERROR_TOOL_EXCLUDE_LIST,
} from "@omo-source/hooks/json-error-recovery/hook";
import { createEmptyTaskResponseDetectorHook } from "@omo-source/hooks/empty-task-response-detector";
export async function emptyTaskWarning() {
  const result = { output: "" };
  await createEmptyTaskResponseDetectorHook({})["tool.execute.after"](
    { tool: "task" },
    result,
  );
  return result.output;
}
export { isHephaestusSupportedModel } from "@omo-source/agents/hephaestus/model-support";
export {
  CONTINUATION_PROMPT,
  MAX_STAGNATION_COUNT,
  DEFAULT_SKIP_AGENTS,
} from "@omo-source/hooks/todo-continuation-enforcer/constants";
import { createBuiltinSkills } from "@oh-my-opencode/skills-loader-core/features/builtin-skills/skills";
import { HANDOFF_TEMPLATE } from "@omo-source/features/builtin-commands/templates/handoff";
import { HYPERPLAN_TEMPLATE } from "@omo-source/features/builtin-commands/templates/hyperplan";
import {
  REFACTOR_TEMPLATE,
  REFACTOR_TEAM_MODE_ADDENDUM,
} from "@omo-source/features/builtin-commands/templates/refactor";
import {
  REMOVE_AI_SLOPS_TEMPLATE,
  REMOVE_AI_SLOPS_TEAM_MODE_ADDENDUM,
} from "@omo-source/features/builtin-commands/templates/remove-ai-slops";
import {
  AGENT_MODEL_REQUIREMENTS,
  CATEGORY_MODEL_REQUIREMENTS,
} from "@oh-my-opencode/model-core/model-requirements";
import { resolveModelWithFallback } from "@oh-my-opencode/model-core/model-resolver";

export const categoryDescriptions = CATEGORY_DESCRIPTIONS;
export const categoryCallerGuidance = CATEGORY_CALLER_GUIDANCE;
// The directory and role prompts use the same pinned default factories.
export const agentDescriptions = {
  oracle: createOracleAgent("").description,
  explore: createExploreAgent("").description,
  librarian: createLibrarianAgent("").description,
  "multimodal-looker": createMultimodalLookerAgent("").description,
  metis: createMetisAgent("").description,
  momus: createMomusAgent("").description,
  "sisyphus-junior":
    createSisyphusJuniorAgentWithOverrides(undefined).description,
};
export const agentMetadata = {
  oracle: ORACLE_PROMPT_METADATA,
  explore: EXPLORE_PROMPT_METADATA,
  librarian: LIBRARIAN_PROMPT_METADATA,
  "multimodal-looker": MULTIMODAL_LOOKER_PROMPT_METADATA,
  metis: metisPromptMetadata,
  momus: {
    ...momusPromptMetadata,
    keyTrigger:
      "Concrete DSH plan draft ready for review → provide its full text to Momus inline before user approval.",
  },
  atlas: {
    ...atlasPromptMetadata,
    keyTrigger:
      "User requests coordinated execution of the approved DSH plan in this session",
    useWhen: [
      "The user approved the current DSH plan",
      ...atlasPromptMetadata.useWhen.slice(1),
    ],
  },
};

export function categoryPrompt(id) {
  const original = CATEGORY_PROMPT_APPENDS[id] ?? "";
  if (id !== "writing") return original;
  return (
    original +
    `

<Document_Delivery>
Use the requested language, audience, format and scope. Reuse supplied findings and authorized files. Keep source links, dates, units and qualifications with their claims. Flag gaps or contradictions. Never invent evidence or repeat completed searches.
For a requested file, write or edit it directly at the agreed path using permitted DSH tools. Respect read-only tasks, approvals and existing edits. If blocked, report the blocker and any actual draft path. Never claim an unsaved file.
Check the saved document, required sections and citations. Return only the actual path, a short summary, checks and unresolved issues. Do not paste the document back unless explicitly requested. For inline-only writing, deliver the requested text without creating a file.
</Document_Delivery>`
  );
}

export function rolePrompt(
  id,
  model,
  agents = [],
  tools = [],
  skills = [],
  categories = [],
  categoryText,
  allowNonGptModel = true,
  taskSystem = false,
) {
  // Request the upstream default prose without selecting a vendor-specific role.
  // The three unframed specialists keep their original prompt exactly.
  const wrap = (body) =>
    frameRole(model ?? "", withoutRefusalRule(body), REFUSAL_IS_FINAL_RULE);
  switch (id) {
    case "sisyphus": {
      const body = buildDefaultSisyphusPrompt(
        "",
        agents,
        categorizeTools(tools),
        skills,
        categories,
        taskSystem,
      ).replace(
        "### Plan Agent Dependency (Non-Claude)",
        "### Plan Agent Dependency",
      );
      // The model-specific block forces all implementation to unspecified-low/high.
      // Keep the original dynamic directory, specialist priority and planning rules.
      const special = buildParallelDelegationSection("", categories);
      return wrap(special ? body.replace(special, "") : body);
    }
    case "hephaestus":
      if (!allowNonGptModel) assertHephaestusSupportedModel(model);
      return wrap(
        buildHephaestusPrompt(
          agents.filter((agent) =>
            ["explore", "librarian", "oracle"].includes(agent.name),
          ),
          categorizeTools(tools),
          skills,
          categories,
          taskSystem,
        ),
      );
    case "prometheus":
      return wrap(planStrategy.source);
    case "atlas":
      return wrap(atlasStrategy.source);
    case "oracle":
      return wrap(createOracleAgent("").prompt);
    case "explore":
      return createExploreAgent("").prompt;
    case "librarian":
      return createLibrarianAgent("").prompt;
    case "multimodal-looker":
      return createMultimodalLookerAgent("").prompt;
    case "metis":
      return wrap(createMetisAgent("").prompt);
    case "momus":
      return wrap(momusStrategy.source);
    case "sisyphus-junior":
      return [wrap(buildSisyphusJuniorPrompt("", taskSystem)), categoryText]
        .filter(Boolean)
        .join("\n\n");
    default:
      return "";
  }
}

export { detectKeywordsWithType };

export function builtinSkills() {
  const items = new Map();
  for (const browserProvider of [
    "playwright",
    "playwright-cli",
    "dev-browser",
  ]) {
    for (const skill of createBuiltinSkills({
      browserProvider,
      teamModeEnabled: true,
    })) {
      const name =
        browserProvider === "playwright-cli" && skill.name === "playwright"
          ? "playwright-cli"
          : skill.name;
      if (!items.has(name)) {
        const template = skill.template
          .replace("`/ulw-plan`, `/ulw-execute`, ", "")
          .replace(/ One exception: inside a `ulw-execute` run,.*$/m, "")
          .replace(
            "direct the user to use `/start-work` instead.",
            "use DSH Plan and submit through exit_plan_mode.",
          );
        items.set(name, { ...skill, name, template });
      }
    }
  }
  const git = items.get("git");
  if (git && !items.has("git-master"))
    items.set("git-master", { ...git, name: "git-master" });
  return [...items.values()];
}

// DSH handles /goal and the host handles /stop-continuation directly. Import
// only the commands that actually send prompt text to the active model.
function teamInstructions(text: string) {
  return text
    .replace(
      /^3\. If `~\/\.omo\/teams\/.*$/m,
      "3. Pass the team specification below directly to DSH. Do not write a configuration file.",
    )
    .replace(/^\*\*Team spec\*\* \(.*$/m, "**Team spec**")
    .replace(
      /team_create\(teamName="(?:refactor|slop)-squad"\)/g,
      "team_create(inline_spec=<team specification above>)",
    )
    .replace(/^The `~\/\.omo\/teams\/.*$/m, "");
}

export function builtinCommands(teamMode = false) {
  const user = "\n\n<user-request>\n$ARGUMENTS\n</user-request>";
  const session =
    "\n\n<session-context>\nSession ID: $SESSION_ID\nTimestamp: $TIMESTAMP\n</session-context>";
  const prompt = (body: string, extra = "") =>
    "<command-instruction>\n" +
    body +
    (teamMode && extra ? "\n" + teamInstructions(extra) : "") +
    "\n</command-instruction>";
  return {
    refactor: {
      description: "分析重构范围，按计划修改并验证",
      template: prompt(REFACTOR_TEMPLATE, REFACTOR_TEAM_MODE_ADDENDUM),
    },
    "remove-ai-slops": {
      description: "清理当前分支中的冗余代码并复核改动",
      template:
        prompt(REMOVE_AI_SLOPS_TEMPLATE, REMOVE_AI_SLOPS_TEAM_MODE_ADDENDUM) +
        user,
    },
    handoff: {
      description: "整理当前进展和接续任务所需的上下文",
      template: prompt(HANDOFF_TEMPLATE) + session + user,
    },
    hyperplan: {
      description: "使用团队模式交叉评审并综合规划方案",
      template: prompt(
        HYPERPLAN_TEMPLATE.replace(
          /If team-mode is unavailable .+$/,
          "If team tools are unavailable, ask the user to enable teamMode.enabled in DSH's OMO settings.",
        ),
      ),
    },
  };
}

export function preferredModel(role, category, available, systemDefault) {
  const requirement = category
    ? CATEGORY_MODEL_REQUIREMENTS[category]
    : AGENT_MODEL_REQUIREMENTS[role];
  return resolveModelWithFallback({
    fallbackChain: requirement?.fallbackChain,
    availableModels: new Set(available),
    systemDefaultModel: systemDefault,
  });
}
