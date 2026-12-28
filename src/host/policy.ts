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
  return name === "omo_directory" || readTool.test(name) || readOnlyMcp(name);
}
export function canDelegate(role: string, planningChild = false) {
  return (
    role !== "off" &&
    role !== "sisyphus-junior" &&
    !planningChild &&
    !readOnlyRoles.has(role)
  );
}

export function checkPlanningWrite(name: string) {
  if (
    canRead(name) ||
    [
      "subagent",
      "send_message",
      "list_agents",
      "get_goal",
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
  return "Prometheus 仅可进行只读调研与规划，请通过 DSH 的 exit_plan_mode 提交审批。";
}

// A waiting Atlas may only report that an existing Goal is blocked.
// Keep update_goal discoverable, then validate its action at dispatch.
export function pendingPlanTool(name: string) {
  return (
    canRead(name) ||
    ["ask_user_question", "ask_user", "get_goal", "update_goal"].includes(name)
  );
}
