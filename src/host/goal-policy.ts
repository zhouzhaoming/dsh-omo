// Task complexity belongs to the model. Only an explicit opt-out is enforced
// locally, before either keyword activation or a native tool call can create a goal.
export function declinesGoal(text: string) {
  const input = text
    .replace(/\x60((?:create_)?goal)\x60/gi, "$1")
    .replace(
      /\x60\x60\x60[\s\S]*?\x60\x60\x60|\x60[^\x60\n]*\x60|“[^”\n]*”|"[^"\n]*"/g,
      " ",
    )
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, " ");
  return (
    /(?:不要|不用|无需|禁止|不允许|不需要|不想|别|勿|不(?=创建|新建|开启|启用|使用))\s*(?:(?:再|自动|给我|帮我|主动|去|使用|用|创建|建立|新建|设置|设定|开启|启用|启动|开|建|调用|一个|任何|原生|DSH)\s*){0,8}(?:(?:create_)?goal\b|目标(?=模式|[\s，。！？、；,.!?;]|$))/i.test(
      input,
    ) ||
    /\b(?:no|without|do not|don't|don’t|never|avoid|skip)\s+(?:(?:automatically|create|creating|set|setting|start|starting|use|using|call|enable|a|any|new|native|dsh)\s+)*(?:create_goal|goals?)\b/i.test(
      input,
    )
  );
}

export function goalCreationPolicy(declined: boolean, ulw: boolean) {
  if (declined)
    return "OMO Goal policy · The user declined a new goal. Do not call create_goal. Continue the task without creating one.";
  return [
    "OMO Goal policy · Follow the user's explicit choice first. Use create_goal for an explicit request to start a goal. Never create one against their wishes or replace an existing or paused goal.",
    "By default, answer questions, explain code, and handle routine lookups or single-step fixes directly. A checklist, several tool calls or delegation alone do not require a goal.",
    "For multi-stage implementation, complex refactoring or sustained debugging, consider a native goal when work needs continuation across turns. Set a concrete, verifiable objective within the user's scope.",
    ulw
      ? "For this ULW request, prioritize the required parallel dispatch first. Then prefer a native goal for substantial unfinished work needing continuation. Skip it if the task is already covered."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
