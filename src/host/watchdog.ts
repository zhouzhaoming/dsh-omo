import type { StreamChunk } from "@deepseek-ai/dsh-llm";
import type { Settings } from "../config";

export function fallbackMode(settings: Settings) {
  if (
    settings.runtimeFallback &&
    !settings.disabledHooks?.includes("runtime-fallback")
  )
    return "runtime";
  if (
    settings.modelFallback &&
    !settings.disabledHooks?.includes("model-fallback")
  )
    return "model";
  return "off";
}

// The DSH request is immutable. Observe the native stream and cancel only
// the live attempt after validating a usable alternative. A late catalog
// lookup loses its authorization as soon as another chunk arrives.
export async function* watchSilence(
  source: AsyncIterable<StreamChunk>,
  signal: AbortSignal,
  timeouts: { first: number; subsequent: number },
  trigger: (current: () => boolean) => Promise<void>,
  failed: (reason: unknown) => void,
): AsyncGenerator<StreamChunk> {
  let revision = 0,
    timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    ++revision;
    clearTimeout(timer);
  };
  function arm(seconds: number) {
    disarm();
    if (seconds <= 0 || signal.aborted) return;
    const generation = revision;
    timer = setTimeout(
      () => {
        const current = () => generation === revision && !signal.aborted;
        if (current()) void trigger(current).catch(failed);
      },
      Math.max(1, seconds * 1000),
    );
    timer.unref();
  }
  signal.addEventListener("abort", disarm, { once: true });
  try {
    arm(timeouts.first);
    for await (const part of source) {
      if (part.type === "finish") disarm();
      else if (
        ((part.type === "text-delta" || part.type === "reasoning-delta") &&
          part.text) ||
        (part.type === "tool-call-delta" && (part.name || part.argumentsDelta))
      )
        arm(timeouts.subsequent);
      yield part;
    }
  } finally {
    disarm();
    signal.removeEventListener("abort", disarm);
  }
}

export function modelErrorName(code?: string) {
  switch (code) {
    case "RATE_LIMIT":
      return "RateLimitError";
    case "TRANSPORT":
    case "STREAM_CLOSED":
      return "ProviderConnectionError";
    case "AUTHENTICATION":
      return "AuthenticationError";
    case "MODEL_NOT_FOUND":
      return "ProviderModelNotFoundError";
    case "CONTEXT_WINDOW_EXCEEDED":
      return "ContextLengthError";
    case "ABORTED":
      return "MessageAbortedError";
    case "TIMEOUT":
      return "TimeoutError";
    default:
      return code;
  }
}
export function routeId(route: { provider: string; model: string }) {
  return JSON.stringify([
    route.provider.toLowerCase(),
    route.model.toLowerCase().replaceAll(".", "-"),
  ]);
}
