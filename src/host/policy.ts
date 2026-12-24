import { normalize } from "node:path";
import { readOnlyMcp } from "./native-tools.ts";

export const readOnlyRoles = new Set([
  "oracle",
  "explore",
  "librarian",
  "metis",
  "momus",
  "multimodal-looker",
]);
const readTool =
  /^(read($|_)|grep($|_)|glob($|_)|list($|_)|search($|_)|web_search$|web_fetch$|webfetch$|session_(list|read|search|info)$|look_at$|lsp_(symbols|goto_definition|find_references|diagnostics|hover)$|skill$|question$)/i;
export const isNativeSpawn = (name: string) =>
  /^(?:subagent(?:$|_spawn|_fork|_acp)|spawn_agent$)/.test(name);
export function canRead(name: string) {
  return readTool.test(name) || readOnlyMcp(name);
}
export function canDelegate(role: string, planningChild = false) {
  return (
    role !== "off" &&
    role !== "sisyphus-junior" &&
    !planningChild &&
    !readOnlyRoles.has(role)
  );
}

export function checkPlanningWrite(
  name: string,
  args: Record<string, unknown>,
  cwd: string,
  allowed: (path: string, root: string) => string | undefined,
) {
  if (
    canRead(name) ||
    [
      "subagent",
      "send_message",
      "list_agents",
      "get_goal",
      "update_goal",
      "create_goal",
      "todo_write",
      "todowrite",
      "write_todos",
      "ask_user",
      "ask_user_question",
      "plan",
      "exit_plan_mode",
    ].includes(name)
  )
    return;
  if (
    ["write", "edit", "multiedit", "write_file", "edit_file"].includes(name)
  ) {
    const paths = [
      args.filePath,
      args.file_path,
      args.path,
      args.file,
      args.rename,
    ].filter((x): x is string => typeof x === "string" && x.length > 0);
    if (paths.length && paths.every((file) => allowed(file, cwd))) return;
  }
  if (name === "apply_patch") {
    const patch = args.patchText ?? args.input ?? args.patch;
    if (typeof patch === "string") {
      const headers = patch
        .split(/\r?\n/)
        .filter(
          (line) =>
            line.trimStart().startsWith("***") &&
            !/^\*\*\* (Begin Patch|End Patch|End of File)$/.test(line),
        );
      if (
        headers.length &&
        headers.every((header) => {
          const found =
            /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/.exec(
              header,
            );
          return found && !!allowed(found[1].trim(), cwd);
        })
      )
        return;
    }
  }
  return "Prometheus 仅可进行规划、只读咨询和写入工作区内 .omo 下的 Markdown 计划文件。";
}

export function isNotepadWrite(name: string, args: Record<string, unknown>) {
  const path = args.file_path ?? args.filePath ?? args.path;
  if (name !== "write" || typeof path !== "string") return false;
  return /(?:^|[\\/])\.omo[\\/]notepads(?:[\\/]|$)/i.test(normalize(path));
}
