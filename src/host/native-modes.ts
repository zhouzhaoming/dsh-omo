import type { ModelSelection } from "../config.ts";

type PlanSelection = { active: boolean; pending?: boolean };
export function selectedPlan(state?: PlanSelection) {
  // An approved exit is pending=false during the next prompt assembly.
  return state?.pending ?? state?.active ?? false;
}

type GoalRef = { id: string; revision: number };
type Goal = GoalRef & { phase: string; activation: string };
type Goals<A> = {
  get(agent: A): Goal | undefined;
  pause(agent: A, ref: GoalRef): Goal;
  resume(agent: A, ref: GoalRef): Goal;
  disarm(agent: A): Goal | undefined;
};

export function activeGoal(goal?: Goal) {
  return goal?.phase === "active" && goal.activation === "armed";
}

// This is a temporary binding, never a second persisted Plan or Goal state.
// A process restart, human edit, clear or replacement invalidates resume rights.
export class PlanBinding {
  readonly restore?: ModelSelection;
  approved = false;
  executorMounted = false;
  private held?: GoalRef & { phase: string };

  constructor(restore?: ModelSelection) {
    this.restore = restore;
  }

  hold<A extends { status: string }>(goals: Goals<A> | undefined, agent: A) {
    const current = goals?.get(agent);
    if (!goals || !current || !activeGoal(current)) return;
    const { id, revision } = current;
    // A host pause cancels a running DSH turn, including the planning turn.
    // In that case withdraw only continuation authority, leaving review intact.
    const paused =
      agent.status === "running"
        ? goals.disarm(agent)
        : goals.pause(agent, { id, revision });
    if (paused && paused.id === id && paused.activation === "disarmed")
      this.held = { id, revision: paused.revision, phase: paused.phase };
  }

  canResume(current?: Goal) {
    const held = this.held;
    return !!(
      this.approved &&
      held &&
      current &&
      current.id === held.id &&
      current.revision === held.revision &&
      current.phase === held.phase &&
      current.activation === "disarmed"
    );
  }

  release<A>(goals: Goals<A> | undefined, agent: A) {
    const held = this.held;
    const resume = goals && held && this.canResume(goals.get(agent));
    this.held = undefined;
    if (resume) goals.resume(agent, { id: held.id, revision: held.revision });
  }
}
