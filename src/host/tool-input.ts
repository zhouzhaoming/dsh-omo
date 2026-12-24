import type { StreamChunk } from "@deepseek-ai/dsh-llm";
import type { Permissions } from "../config.ts";
import { toolPermission } from "./permissions.ts";
type ProtectedTodos = (proposed: unknown) => unknown[] | undefined;
import type { HashlineReads } from "./hashline.ts";
import {
  truncateLabel,
  buildEnvPrefix,
  NON_INTERACTIVE_ENV,
  SHELL_COMMAND_PATTERNS,
} from "@dsh-omo/upstream";

const prefixes = {
  pwsh: buildEnvPrefix(NON_INTERACTIVE_ENV, "powershell"),
  bash: buildEnvPrefix(NON_INTERACTIVE_ENV, "unix"),
};
// Match the command slot in a compound statement. This scan is only a
// hint for noninteractive defaults, never an authorization decision.
function invokesGit(command: string, shell: "pwsh" | "bash") {
  let quote = "",
    start = true;
  const escape = shell === "pwsh" ? String.fromCharCode(96) : "\\";
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (ch === escape && quote !== "'") {
      i++;
      start = false;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      start = false;
      continue;
    }
    if (ch === "#" && (start || /\s/.test(command[i - 1]))) {
      const end = command.indexOf("\n", i);
      if (end < 0) break;
      i = end;
      start = true;
      continue;
    }
    if (";|&({\n\r".includes(ch)) {
      start = true;
      continue;
    }
    if (/\s/.test(ch)) continue;
    if (start && /^git(?:\.exe)?(?=$|[\s;|&)}])/i.test(command.slice(i, i + 9)))
      return true;
    start = false;
  }
  return false;
}
const interactive = SHELL_COMMAND_PATTERNS.banned
  .filter((word) => !word.includes("("))
  .map((word) => new RegExp("\\b" + word + "\\b"));
export function interactiveWarning(command: string) {
  const found = interactive.find((re) => re.test(command))?.exec(command)?.[0];
  return found
    ? "Warning: '" +
        found +
        "' is an interactive command that may hang in non-interactive environments."
    : "";
}
function questionArgs(input: Record<string, unknown>) {
  if (!Array.isArray(input.questions)) return;
  let changed = false;
  for (const question of input.questions) {
    if (!Array.isArray(question?.options)) continue;
    const unique = new Set<string>();
    const labels: string[] = [];
    for (const option of question.options) {
      if (typeof option?.label !== "string") return;
      const label = truncateLabel(option.label);
      // Two different choices must never collapse to the same answer.
      if (unique.has(label) || /[\uD800-\uDBFF]\.\.\.$/.test(label)) return;
      unique.add(label);
      labels.push(label);
    }
    question.options.forEach((o: { label: string }, i: number) => {
      if (labels[i] !== o.label) {
        o.label = labels[i];
        changed = true;
      }
    });
  }
  return changed ? JSON.stringify(input) : undefined;
}
export function inputFor(
  name: string,
  args: string,
  disabled: string[],
  permissions?: Permissions,
  protect?: ProtectedTodos,
  reads?: HashlineReads,
) {
  try {
    if (name === "edit" && reads) {
      const replacement = reads.translate(JSON.parse(args));
      if (replacement) return JSON.stringify(replacement);
    }
    if (
      name === "todo_write" &&
      protect &&
      !disabled.includes("compaction-todo-preserver")
    ) {
      const data = JSON.parse(args);
      const snapshot = protect(data.todos);
      if (snapshot) return JSON.stringify({ ...data, todos: snapshot });
    }
    if (
      (name === "ask_user_question" || name === "askuserquestion") &&
      !disabled.includes("question-label-truncator")
    )
      return questionArgs(JSON.parse(args)) ?? args;
    if (
      (name === "pwsh" || name === "bash") &&
      !disabled.includes("non-interactive-env")
    ) {
      const data = JSON.parse(args);
      if (
        typeof data?.command === "string" &&
        !data.command.trimStart().startsWith(prefixes[name].trim()) &&
        invokesGit(data.command, name)
      ) {
        const changed = {
          ...data,
          command: prefixes[name] + " " + data.command,
        };
        // Keep the exact input when a scoped rule would change its answer.
        // DSH still inspects the full resulting command before execution.
        const original = toolPermission(permissions, name, data);
        if (
          original === "deny" ||
          original === "ask" ||
          original !== toolPermission(permissions, name, changed)
        )
          return args;
        return JSON.stringify(changed);
      }
    }
  } catch {
    /* Keep malformed JSON for the ordinary DSH error response. */
  }
  return args;
}
// Adapt before the harness assembles, logs and authorizes the tool call.
// Buffer target deltas only. Non-target blocks, usage, failure and replay
// metadata stay native, including an interrupted call with no final block.
export async function* adaptInputs(
  source: AsyncIterable<StreamChunk>,
  disabled: string[],
  permission?: Permissions,
  protect?: ProtectedTodos,
  reads?: HashlineReads,
): AsyncGenerator<StreamChunk> {
  type Delta = Extract<StreamChunk, { type: "tool-call-delta" }>;
  const held = new Map<number, Delta[]>();
  const unchanged = new Set<number>();
  for await (const part of source) {
    if (part.type === "tool-call-delta" && !unchanged.has(part.index)) {
      const list = held.get(part.index) ?? [];
      list.push(part);
      held.set(part.index, list);
      if (
        part.name &&
        !(reads && part.name === "edit") &&
        ![
          "ask_user_question",
          "askuserquestion",
          "pwsh",
          "bash",
          "todo_write",
        ].includes(part.name)
      ) {
        unchanged.add(part.index);
        held.delete(part.index);
        yield* list;
      }
      continue;
    }
    if (part.type === "block-end" && part.block.type === "tool-call") {
      const pending = held.get(part.index) ?? [];
      held.delete(part.index);
      const block = part.block;
      const args = inputFor(
        block.name,
        block.arguments,
        disabled,
        permission,
        protect,
        reads,
      );
      if (args !== block.arguments && !unchanged.has(part.index)) {
        if (pending.length)
          yield {
            type: "tool-call-delta",
            index: part.index,
            id: block.id,
            name: block.name,
            argumentsDelta: args,
          };
        yield { ...part, block: { ...block, arguments: args } };
        continue;
      }
      yield* pending;
    }
    if (part.type === "finish") {
      for (const list of held.values()) yield* list;
      held.clear();
    }
    yield part;
  }
  for (const list of held.values()) yield* list;
}
