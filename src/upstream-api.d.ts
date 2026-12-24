declare module "@dsh-omo/upstream" {
  export const SKILL_MCP_DESCRIPTION: string;
  export const BUILTIN_MCP_TOOL_HINTS: Record<string, string[]>;
  export function parseSkillMcpArguments(
    value?: string | Record<string, unknown>,
  ): Record<string, unknown>;
  export const DEDUP_WINDOW_MS: number;
  export function hasNewCommentsOnly(
    before: string | undefined,
    after: string | undefined,
  ): boolean;
  export function extractApplyPatchEdits(
    details: unknown,
    args?: Record<string, unknown>,
  ): { filePath: string; before: string; after: string }[];
  export function sendAndCloseStdin(
    stdin: import("node:stream").Writable,
    input: string,
  ): Promise<void>;
  export function runCommentChecker(
    input: {
      binaryPath: string;
      customPrompt?: string;
      hookInput: {
        session_id: string;
        tool_name: string;
        transcript_path: string;
        cwd: string;
        hook_event_name: "PostToolUse";
        tool_input: {
          file_path: string;
          old_string: string;
          new_string: string;
        };
      };
    },
    options: {
      existsSync(path: string): boolean;
      spawn(args: readonly string[]): {
        stdin: { send(input: string): Promise<void> };
        stdout: ReadableStream<Uint8Array>;
        stderr: ReadableStream<Uint8Array>;
        exited: Promise<number>;
        kill(signal: "SIGTERM" | "SIGKILL"): void;
      };
    },
  ): Promise<{ hasComments: boolean; message: string; failure?: unknown }>;
  export interface LookAtArgs {
    file_path?: string;
    file_paths?: string[];
    image_data?: string;
    image_data_list?: string[];
    goal: string;
  }
  export const LOOK_AT_DESCRIPTION: string;
  export function normalizeLookAt(args: LookAtArgs): LookAtArgs;
  export function validateLookAt(args: LookAtArgs): string | null;
  export function inferMimeTypeFromBase64(source: string): string;
  export function extractBase64Data(source: string): string;
  export function buildLookAtPrompt(
    goal: string,
    files: { filename: string }[],
  ): string;
  export const TRUNCATE_CONFIG: {
    maxTruncateAttempts: number;
    minOutputSizeToTruncate: number;
    targetTokenRatio: number;
    charsPerToken: number;
  };
  export function parseAnthropicTokenLimitError(
    error: unknown,
  ): { currentTokens: number; maxTokens: number } | null;
  export function calculateTargetBytesToRemove(
    current: number,
    max: number,
    ratio: number,
    chars: number,
  ): { tokensToReduce: number; targetBytesToRemove: number };
  export const COMPACTION_CONTEXT_PROMPT: string;
  export class TaskHistory {
    record(
      parent: string,
      entry: {
        id: string;
        sessionID: string;
        agent: string;
        category?: string;
        description: string;
        status: string;
      },
    ): void;
    formatForCompaction(parent: string): string | null;
  }
  export const POLLING_INTERVAL_MS: number,
    TASK_CLEANUP_DELAY_MS: number,
    TASK_TTL_MS: number,
    DEFAULT_STALE_TIMEOUT_MS: number,
    DEFAULT_MESSAGE_STALENESS_TIMEOUT_MS: number,
    DEFAULT_SESSION_GONE_TIMEOUT_MS: number;
  export type PollTask = {
    id: string;
    sessionId: string;
    status: "running";
    startedAt: Date;
    teamRunId?: string;
    progress?: { lastUpdate: Date; toolCalls: number };
    consecutiveMissedPolls?: number;
  };
  type PollState = {
    sessionStatuses: Record<string, { type: string }>;
    now: number;
  };
  export function pruneStaleTasksAndNotifications(
    options: PollState & {
      tasks: Map<string, PollTask>;
      notifications: Map<string, PollTask[]>;
      taskTtlMs?: number;
      taskCleanupDelayMs?: number;
      onTaskPruned: (id: string, task: PollTask, message: string) => void;
    },
  ): void;
  export function checkAndInterruptStaleTasks(
    options: PollState & {
      tasks: Iterable<PollTask>;
      config: import("./config").BackgroundSettings;
      getSessionActivity: (
        id: string,
      ) => Promise<
        | { type: "missing" | "unavailable" }
        | { type: "activity"; activity: Date }
      >;
      client: {
        exists: (id: string) => Promise<"exists" | "missing" | "unknown">;
        expired: (
          task: PollTask,
          key:
            | "staleTimeoutMs"
            | "messageStalenessTimeoutMs"
            | "sessionGoneTimeoutMs",
          reason: string,
          minutes: number,
          suffix: string,
        ) => void;
      };
    },
  ): Promise<void>;
  export const PROJECT_MARKERS: readonly string[],
    EXCLUDED_DIRS: Set<string>,
    RULE_EXTENSIONS: readonly string[],
    GITHUB_INSTRUCTIONS_PATTERN: RegExp,
    PROJECT_RULE_SUBDIRS: readonly [string, string][];
  export function parseFrontmatter(
    content: string,
    options: { mode: "rule" },
  ): { data: Record<string, unknown>; body: string; parseError: boolean };
  export function createContentHash(body: string): string;
  export function shouldApplyRule(
    metadata: Record<string, unknown>,
    file: string,
    root: string,
  ): { applies: boolean; reason?: string };
  export function sortCandidates<
    T extends {
      source: string;
      realPath: string;
      relativePath: string;
      distance: number;
      isGlobal: boolean;
    },
  >(items: T[]): T[];
  export function getApplyPatchTargetPaths(
    metadata: unknown,
    args: unknown,
  ): string[];
  export function appendInjectedRulesToOutput(
    out: { output: string },
    rules: {
      relativePath: string;
      distance: number;
      matchReason: string;
      content: string;
    }[],
    id: string,
    truncator: {
      truncate: (
        id: string,
        text: string,
      ) => Promise<{ result: string; truncated: boolean }>;
    },
  ): Promise<void>;
  export const HASHLINE_EDIT_DESCRIPTION: string;
  export function computeLineHash(number: number, line: string): string;
  export function parseLineRef(ref: string): { line: number; hash: string };
  interface HashEdit {
    op: "replace" | "append" | "prepend";
    pos?: string;
    end?: string;
    lines: string | string[];
  }
  export function normalizeHashlineEdits(edits: unknown[]): HashEdit[];
  export function applyHashlineEditsWithReport(
    text: string,
    edits: HashEdit[],
  ): { content: string; noopEdits: number; deduplicatedEdits: number };
  export function extractSinglePlanPath(text: string): string | null;
  export function extractMomusVerdictBlock(text: string): string | null;
  export function parseMomusVerdict(text: string): "okay" | "reject" | null;
  export function createEnvContext(): string;
  export function classifyFinalWaveVerdict(
    output: string,
  ): "approve" | "reject" | "missing";
  export function finalWaveState(body: string): {
    pendingImplementationTaskCount: number;
    pendingFinalWaveTaskCount: number;
  };
  export function shouldPauseForFinalWaveApproval(input: {
    planPath: string;
    taskOutput: string;
    sessionState: object;
  }): boolean;
  export function buildOrchestratorReminder(
    name: string,
    progress: { total: number; completed: number },
    id: string,
    autoCommit: boolean,
    includeGate?: boolean,
  ): string;
  export function buildFinalWaveApprovalReminder(
    name: string,
    progress: { total: number; completed: number },
    id: string,
  ): string;
  export function buildMissingVerdictEscalation(
    name: string,
    label: string,
    id: string,
  ): string;
  export function buildRejectedVerdictEscalation(
    name: string,
    label: string,
    id: string,
  ): string;
  export function buildStandaloneVerificationReminder(id: string): string;
  export function trimToolsToCap(
    tools: Record<string, unknown>,
    maxTools: number,
  ): void;
  export function validateGatewayUrl(url: string): boolean;
  export function mapRawEventToOpenClawEvents(event: string): string[];
  export function interpolateInstruction(
    template: string,
    variables: Record<string, string | undefined>,
  ): string;
  export function resolveGateway(
    config: import("./config").GatewaySettings,
    event: string,
  ): {
    gatewayName: string;
    gateway: NonNullable<
      import("./config").GatewaySettings["gateways"]
    >[string];
    instruction: string;
  } | null;
  export function sisyphusGpt(
    provider: string,
    model: string,
  ): { redirect: boolean; variant?: string };
  export function buildTaskPrompt(
    prompt: string,
    agent: string,
    tdd?: boolean,
  ): string;
  export function buildPlanAgentSystemPrepend(
    categories: unknown[],
    skills: unknown[],
  ): string;
  export const TASK_READERS: string[];
  export const TASK_READER_MESSAGE: string;
  export const TODOWRITE_DESCRIPTION: string;
  export function truncateLabel(label: string): string;
  export const NON_INTERACTIVE_ENV: Record<string, string>;
  export const SHELL_COMMAND_PATTERNS: { banned: readonly string[] };
  export function buildEnvPrefix(
    env: Record<string, string>,
    shell: "unix" | "powershell",
  ): string;
  export const AGENT_ELIGIBILITY_REGISTRY: Record<
    string,
    { verdict: "eligible" | "conditional" | "hard-reject" }
  >;
  export interface TeamSpec {
    name: string;
    leadAgentId: string;
    members: {
      name: string;
      kind: "category" | "subagent_type";
      subagent_type?: string;
      category?: string;
      prompt?: string;
    }[];
  }
  export const TeamSpecSchema: { parse(input: unknown): TeamSpec };
  export function normalizeTeamSpecInput(
    input: unknown,
    options: {
      callerTeamLead: { agentTypeId: string; isEligibleForTeamLead: boolean };
      defaultCategoryName?: string;
    },
  ): unknown;
  export function validateTeam(spec: TeamSpec): void;
  export function buildTeamModeStatusContent(): string;
  export function shouldRetryError(failure: {
    name?: string;
    message?: string;
    statusCode?: number;
  }): boolean;
  export type MonitorLine = {
    stream: "stdout" | "stderr";
    seq: number;
    text: string;
    truncated?: boolean;
  };
  export type MonitorBatch = {
    monitorId: string;
    batchSeq: number;
    lines: MonitorLine[];
    stillRunning: boolean;
  };
  export type MonitorCounters = {
    totalLines: number;
    matchedLines: number;
    unmatchedLines: number;
    droppedMatched: number;
    droppedUnmatched: number;
    bytesDropped: number;
    lastSequence: number;
  };
  type DecodeResult = {
    lines: { text: string; truncated?: boolean }[];
    binarySuppressedBytes: number;
  };
  export class LineStream {
    constructor(opts: { lineMaxBytes: number });
    feed(chunk: Uint8Array): DecodeResult;
    flush(): DecodeResult;
  }
  export class MonitorRingBuffer {
    constructor(opts: { ringMaxLines: number });
    push(line: MonitorLine, matched: boolean): void;
    query(opts: {
      stream: "all" | "unmatched" | "matched";
      since_sequence?: number;
      limit?: number;
    }): { lines: MonitorLine[]; counters: MonitorCounters };
    getCounters(): MonitorCounters;
  }
  export class MonitorBatcher {
    constructor(opts: {
      batchMaxLines: number;
      batchMaxBytes: number;
      flushIntervalMs: number;
    });
    onBatch(callback: (batch: MonitorBatch) => void): void;
    push(line: MonitorLine): void;
    flushNow(options?: { allowEmpty?: boolean }): void;
    destroy(): void;
  }
  export function createMonitorFilter(
    pattern: string | undefined,
    opts: { patternMaxLength: number },
  ): { filter: { matches: (s: string) => boolean } | null; error?: string };
  export function formatMonitorBatch(
    record: { id: string; label: string; status: string; exitCode?: number },
    batch: MonitorBatch,
    counters: MonitorCounters,
  ): string;
  export function createMonitorStatusInjectorHook(
    manager: {
      list: (id: string) => {
        id: string;
        label: string;
        status: string;
        counters: MonitorCounters;
      }[];
    },
    cfg: { enabled: boolean },
  ): {
    "experimental.chat.messages.transform": (
      input: { sessionID: string },
      output: {
        messages: {
          info: { role: string };
          parts: { text?: string; type: string }[];
        }[];
      },
    ) => Promise<void>;
  };
  export function detectThinkKeyword(text: string): boolean;
  export function isAlreadyHighVariant(model: string): boolean;
  export function isSimpleFileReadCommand(command: string): boolean;
  export const FILE_READ_WARNING: string;
  export function injectGitMasterConfig(
    template: string,
    config?: {
      commit_footer?: boolean | string;
      include_co_authored_by?: boolean;
      git_env_prefix?: string;
    },
    shellType?: "powershell" | "unix",
  ): string;
  interface Window {
    lastSignature: string;
    consecutiveCount: number;
    threshold: number;
  }
  type Breaker = {
    enabled: boolean;
    maxToolCalls: number;
    consecutiveThreshold: number;
  };
  export function resolveCircuitBreakerSettings(config?: {
    circuitBreaker?: Partial<Breaker>;
  }): Breaker;
  export function recordToolCall(
    window: Window | undefined,
    name: string,
    settings: Breaker,
    input?: Record<string, unknown> | null,
  ): Window;
  export function detectRepetitiveToolUse(window: Window): {
    triggered: boolean;
    toolName?: string;
    repeatedCount?: number;
  };
  export const BOULDER_COMPLETE_PROMPT: string;
  export const DEFAULT_STALE_WORK_THRESHOLD_MS: number;
  export function isWorkStale(input: {
    lastActivityMs: number | null;
    nowMs: number;
    thresholdMs: number;
  }): boolean;
  export function formatDurationHuman(ms: number): string;
  export function planTaskRows(markdown: string): {
    key: string;
    label: string;
    title: string;
    section: "todo" | "final-wave";
    status: "open" | "done" | "in-progress";
  }[];
  export function parsePlanChecklist(markdown: string): {
    total: number;
    completed: number;
    remaining: number;
    nextTaskLabel: string | null;
  };
  export function parsePlanRequest(prompt: string): {
    planName: string | null;
    explicitWorktreePath: string | null;
    makePr: boolean;
    ship: boolean;
    light: boolean;
  };
  export const NOTEPAD_DIRECTIVE: string;
  export const SYSTEM_DIRECTIVE_PREFIX: string;
  export const EDIT_ERROR_PATTERNS: readonly string[];
  export const EDIT_ERROR_REMINDER: string;
  export const JSON_ERROR_PATTERNS: readonly RegExp[];
  export const JSON_ERROR_REMINDER: string;
  export const TARGET_TOOLS: ReadonlySet<string>;
  export const REMINDER_MESSAGE: string;
  export function buildReminderMessage(
    skills: { name: string; location: string }[],
  ): string;
  export function normalizePlanEffort(
    body: string,
  ): { content: string; band: string; original: string } | null;
  export function analyzeStructuredSections(body: string): {
    rawCount: number;
    hasEmptySection: boolean;
    hasMalformedRows: boolean;
    recognized: boolean;
  };
  export function buildPlanWarning(
    raw: number,
    parsed: number,
    empty: boolean,
  ): string;
  export function detectDelegateTaskError(
    body: string,
  ): { errorType: string; originalOutput: string } | null;
  export function buildRetryGuidance(error: {
    errorType: string;
    originalOutput: string;
  }): string;
  export const JSON_ERROR_TOOL_EXCLUDE_LIST: readonly string[];
  export function emptyTaskWarning(): Promise<string>;
  export const PLANNING_CONSULT_WARNING: string;
  export function isHephaestusSupportedModel(model?: string): boolean;
  export const CONTINUATION_PROMPT: string;
  export const MAX_STAGNATION_COUNT: number;
  export const DEFAULT_SKIP_AGENTS: string[];
  export function resolveAllowedFile(
    path: string,
    workspace: string,
    mode?: "content" | "entry",
  ): string | undefined;
  export const categoryDescriptions: Record<string, string>;
  export const agentMetadata: Record<string, Record<string, unknown>>;
  export function categoryPrompt(id: string, model?: string): string;
  export function buildSystemContentWithTokenLimit(
    input: {
      skillContent?: string;
      categoryPromptAppend?: string;
    },
    limit?: number,
  ): string | undefined;
  export function rolePrompt(
    id: string,
    model: string,
    agents?: unknown[],
    tools?: string[],
    skills?: unknown[],
    categories?: unknown[],
    categoryText?: string,
    allowNonGptModel?: boolean,
    taskSystem?: boolean,
  ): string;
  export function detectKeywordsWithType(
    text: string,
    ...rest: unknown[]
  ): unknown;
  export function builtinSkills(): {
    name: string;
    description: string;
    template: string;
    metadata?: Record<string, string>;
  }[];
  export function builtinCommands(): Record<
    string,
    { description: string; template: string; agent?: string }
  >;
  export function preferredModel(
    role: string,
    category: string | undefined,
    available: string[],
    systemDefault?: string,
  ): { model: string; source: string; variant?: string } | undefined;
}
