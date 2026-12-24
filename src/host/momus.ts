import { createHash } from "node:crypto";
import { relative, resolve } from "node:path";
import {
  extractSinglePlanPath,
  extractMomusVerdictBlock,
  parseMomusVerdict,
} from "@dsh-omo/upstream";
import { readPlanBody, type PlanFS } from "./plans";
import { z } from "zod";

export const reviewSchema = z.object({
  verdict: z.enum(["okay", "reject"]),
  planPath: z.string(),
  reviewedAt: z.string(),
  model: z.string().optional(),
  planHash: z.string(),
  durationMs: z.number().nonnegative(),
  reviewerOutput: z.string(),
});
export async function momusReview(
  fs: PlanFS,
  cwd: string,
  prompt: string,
  text: string,
  started: number,
  signal: AbortSignal,
  model?: string,
) {
  const verdict = parseMomusVerdict(text);
  const path = extractSinglePlanPath(prompt.replaceAll("\\", "/"));
  if (!verdict || !path) return;
  const file = relative(resolve(cwd, ".omo/plans"), resolve(cwd, path));
  if (!file || /[\\/:]/.test(file)) return;
  const body = await readPlanBody(fs, cwd, file, signal);
  return reviewSchema.parse({
    verdict,
    planPath: ".omo/plans/" + file,
    reviewedAt: new Date().toISOString(),
    model,
    planHash: createHash("sha256").update(body, "utf8").digest("hex"),
    durationMs: Math.max(0, Date.now() - started),
    reviewerOutput: extractMomusVerdictBlock(text) ?? text,
  });
}
