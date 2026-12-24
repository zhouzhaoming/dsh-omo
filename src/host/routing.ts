import type { Definition, ModelSelection } from "../config";

export function modelKey(model: ModelSelection): string {
  return JSON.stringify([
    model.provider,
    model.model,
    model.reasoningEffort ?? null,
  ]);
}
export function uniqueModels(
  models: (ModelSelection | null | undefined)[],
): ModelSelection[] {
  const choices = new Map<string, ModelSelection>();
  for (const model of models)
    if (model?.model && model.provider) choices.set(modelKey(model), model);
  return [...choices.values()];
}
/** Route ordering only. Native DSH owns provider availability and validation. */
export class ModelOrder {
  private indices = new Map<string, number>();
  candidates(id: string, def?: Definition, primary?: ModelSelection | null) {
    const choices = uniqueModels([
      primary ?? def?.model,
      ...(def?.models ?? []),
    ]);
    if (choices.length > 1 && def?.distribution === "roundRobin") {
      const position = (this.indices.get(id) ?? 0) % choices.length;
      this.indices.set(id, (position + 1) % choices.length);
      choices.push(...choices.splice(0, position));
    }
    return uniqueModels([...choices, ...(def?.fallbackModels ?? [])]);
  }
}
export async function firstAvailable(
  choices: ModelSelection[],
  check: (model: ModelSelection) => Promise<void>,
  signal?: AbortSignal,
) {
  let failure: unknown;
  for (const model of choices) {
    signal?.throwIfAborted();
    try {
      await check(model);
      return model;
    } catch (e) {
      failure = e;
    }
  }
  signal?.throwIfAborted();
  if (failure) throw failure;
  return undefined;
}
export function retryableFailure(
  error: { code?: string; status?: number },
  statuses = [429, 500, 502, 503, 504],
) {
  if (
    !["RATE_LIMIT", "SERVER", "TIMEOUT", "TRANSPORT", "STREAM_CLOSED"].includes(
      error.code ?? "",
    )
  )
    return false;
  return error.status === undefined || statuses.includes(error.status);
}
