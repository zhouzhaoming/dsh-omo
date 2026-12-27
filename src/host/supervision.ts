// OmO 47bb0e9d, unstable-agent-babysitter and delegate-task. Only observe
// native activity timestamps. No message content is needed for supervision.
export function needsSupervision(
  model: string | undefined,
  explicit?: boolean,
) {
  return explicit ?? /gemini|minimax/i.test(model ?? "");
}

export class ChildActivity {
  private last: number;
  private warned = -Infinity;
  private readonly role: string;
  private readonly description: string;
  constructor(role: string, description: string, now = Date.now()) {
    this.role = role;
    this.description = description;
    this.last = now;
  }
  observe(type: string, now = Date.now()) {
    if (
      [
        "assistant/message",
        "tool/call",
        "tool/result",
        "user/message",
      ].includes(type)
    )
      this.last = now;
  }
  reminder(
    id: string,
    timeoutMs = 120000,
    lastUser = -Infinity,
    now = Date.now(),
  ) {
    if (
      now - this.last < timeoutMs ||
      now - lastUser <= 2000 ||
      now - this.warned < 300000
    )
      return;
    this.warned = now;
    return `Unstable background agent appears idle for ${Math.round((now - this.last) / 1000)}s.

Task ID: ${id}
Description: ${this.description}
Agent: ${this.role}
Status: running
Session ID: ${id}

Suggested actions:
- background_output task_id="${id}" full_session=true include_tool_results=true message_limit=50
- background_cancel taskId="${id}"

This is a reminder only. No automatic action was taken.`;
  }
}

export function supervisionResult(
  model: string,
  reason: string,
  empty: boolean,
) {
  if (reason !== "completed")
    return "SUPERVISED TASK FAILED (" + reason + ")\n";
  if (empty) return "SUPERVISED TASK FAILED (empty output)\n";
  return (
    "SUPERVISED TASK COMPLETED SUCCESSFULLY\n\nIMPORTANT: This model (" +
    model +
    ") is marked as unstable/experimental.\nThe native DSH child was monitored. Do NOT retry automatically if you see this message - the task already succeeded.\n\nRESULT:\n"
  );
}

export async function waitForChild<T>(
  result: Promise<T>,
  id: string,
  stop: () => Promise<void> | void,
  ms = 1800000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(expired), ms);
  });
  const expired = new Error(
    "Timed out waiting for OMO subagent after " + ms + "ms. Session ID: " + id,
  );
  try {
    return await Promise.race([result, timeout]);
  } catch (error) {
    if (error === expired) {
      try {
        await stop();
      } catch (cause) {
        throw new Error(expired.message + " (cleanup failed)", { cause });
      }
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
