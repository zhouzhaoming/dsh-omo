// Re-audit the pending sampling and provider-specific items on a DSH upgrade.
// Use the installed TypeScript contract, including inherited fields.
import type { LlmCallConfig, LlmCallControls } from "@deepseek-ai/dsh-llm";
import type { ModelSelection, ModelCandidate } from "../src/config.ts";
type Assert<T extends true> = T;
type Equal<T, U> = [T, U] extends [U, T] ? true : false;
type Controls = "reasoningEffort" | "maxTokens" | "temperature" | "stop";
type Routing = "provider" | "model";
export type DshContract = [
  Assert<Equal<keyof LlmCallControls, Controls>>,
  Assert<Equal<keyof LlmCallConfig, Controls | Routing>>,
  Assert<Equal<keyof ModelSelection, Routing | "reasoningEffort">>,
  Assert<Equal<keyof ModelCandidate, Exclude<keyof LlmCallConfig, "stop">>>,
];
