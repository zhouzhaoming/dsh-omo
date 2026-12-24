import { createHash } from "node:crypto";
import { z } from "zod";
import {
  buildOrchestratorReminder,
  buildFinalWaveApprovalReminder,
  buildRejectedVerdictEscalation,
  buildMissingVerdictEscalation,
  buildStandaloneVerificationReminder,
  classifyFinalWaveVerdict,
  shouldPauseForFinalWaveApproval,
  finalWaveState,
  parsePlanChecklist,
} from "@dsh-omo/upstream";

// Use the published Atlas instructions with native DSH tool names. The session
// id is minted by DSH and the plan is always read through the workspace service.
function adapt(text: string) {
  return text
    .replaceAll(
      "task(task_id=",
      'subagent(description="Continue review", session_id=',
    )
    .replaceAll("task()", "subagent()")
    .replaceAll("task_id", "session_id")
    .replaceAll("load_skills=[], ", "")
    .replaceAll("todowrite", "todo_write")
    .replaceAll("Run `todoread`", "Inspect the native todo list")
    .replaceAll("`interactive_bash`", "the available DSH terminal tools");
}
export const atlasCheckpoint = z.object({
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  approvals: z.array(z.string()),
  pause: z.enum(["approval", "rejected", "missing"]).optional(),
});
type Checkpoint = z.infer<typeof atlasCheckpoint>;
type ReviewState = {
  digest: string;
  approvals: Set<string>;
  pause?: Checkpoint["pause"];
};
function finalReviewNotice(reason: NonNullable<Checkpoint["pause"]>) {
  const status = {
    approval:
      "All independent reviews passed. Explicit approval is still required before marking the plan complete.",
    rejected:
      "A reviewer rejected the plan. Address the findings and repeat the review before marking it complete.",
    missing:
      "A reviewer returned no unambiguous verdict. Obtain a clear verdict before marking the plan complete.",
  }[reason];
  return (
    "The last Atlas final review paused. " +
    status +
    " Follow the new user instruction. A new message alone is not approval."
  );
}

// A relay, a historical status without a stop reason or a structured payload
// is never a review. DSH identifies the author on its own settlement notice.
export function settledReview(message: {
  source?: { kind: string; stopReason?: string; senderSessionId?: string };
  content: { type: string; text?: string }[];
}) {
  const source = message.source;
  if (
    source?.kind !== "subagent-settled" ||
    source.stopReason !== "completed" ||
    !source.senderSessionId
  )
    return;
  const closing = message.content[1];
  const output =
    closing?.type === "text" && closing.text === "Its closing message:"
      ? message.content
          .slice(2)
          .filter(
            (p) =>
              p.type === "text" && !p.text?.startsWith("Structured result: "),
          )
          .map((p) => p.text)
          .join("\n")
      : "";
  return { id: source.senderSessionId, output };
}
export class AtlasReviews {
  private states = new WeakMap<object, ReviewState>();
  restore(parent: object, saved?: Checkpoint) {
    if (saved)
      this.states.set(parent, {
        ...saved,
        approvals: new Set(saved.approvals),
      });
    else this.clear(parent);
  }
  checkpoint(parent: object): Checkpoint | undefined {
    const state = this.states.get(parent);
    if (!state || (!state.pause && !state.approvals.size)) return;
    return {
      digest: state.digest,
      approvals: [...state.approvals],
      pause: state.pause,
    };
  }
  resume(parent: object) {
    const pause = this.states.get(parent)?.pause;
    if (!pause) return;
    this.clear(parent);
    return finalReviewNotice(pause);
  }
  clear(parent: object) {
    this.states.delete(parent);
  }
  waiting(parent: object) {
    return this.states.get(parent)?.pause !== undefined;
  }
  complete(
    parent: object,
    id: string,
    output: string,
    autoCommit: boolean,
    plan?: { file: string; body: string },
  ) {
    if (!plan) return adapt(buildStandaloneVerificationReminder(id));
    const { file, body } = plan;
    const name = file.replace(/\.md$/i, "");
    const progress = parsePlanChecklist(body);
    const wave = finalWaveState(body);
    let state = this.states.get(parent);
    if (state?.pause) return finalReviewNotice(state.pause);
    const digest = createHash("sha256")
      .update(file)
      .update("\0")
      .update(body)
      .digest("hex");
    if (!state || state.digest !== digest) {
      state = { digest, approvals: new Set() };
      this.states.set(parent, state);
    }
    if (
      wave.pendingImplementationTaskCount === 0 &&
      wave.pendingFinalWaveTaskCount > 0
    ) {
      const verdict = classifyFinalWaveVerdict(output);
      const label = progress.nextTaskLabel ?? "the final-wave task";
      if (verdict === "missing") {
        state.pause = "missing";
        return adapt(buildMissingVerdictEscalation(name, label, id));
      } else if (verdict === "reject") {
        state.pause = "rejected";
        return adapt(buildRejectedVerdictEscalation(name, label, id));
      } else if (!state.approvals.has(id)) {
        state.approvals.add(id);
        if (
          shouldPauseForFinalWaveApproval({
            planPath: body,
            taskOutput: output,
            sessionState: {
              pendingFinalWaveTaskCount: wave.pendingFinalWaveTaskCount,
              approvedFinalWaveTaskCount: state.approvals.size - 1,
            },
          })
        ) {
          state.pause = "approval";
          return adapt(buildFinalWaveApprovalReminder(name, progress, id));
        }
      }
      return "Final review recorded. Continue the remaining independent reviews. Leave the final checkboxes unchanged until all reviews pass and the user explicitly approves.";
    }
    if (!progress.remaining)
      return "Verify the reported result. Read the current plan before taking any further action.";
    return (
      adapt(buildOrchestratorReminder(name, progress, id, autoCommit)) +
      "\nUse only available DSH tools and honor the current user instructions and permissions for all changes, including commits."
    );
  }
}
