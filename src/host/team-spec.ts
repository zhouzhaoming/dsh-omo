import { z } from "zod";
import {
  AGENT_ELIGIBILITY_REGISTRY,
  normalizeTeamSpecInput,
  TeamSpecSchema,
  validateTeam,
} from "@dsh-omo/upstream";
import {
  activeRole,
  auxiliaryRole,
  activeCategory,
  type Settings,
} from "../config";

// Accept only fields DSH can enforce. Never silently discard OpenCode
// workspace, worktree, backend or permission policy overrides.
const member = z
  .strictObject({
    name: z.string().optional(),
    kind: z.enum(["category", "subagent_type"]).optional(),
    category: z.string().min(1).optional(),
    subagent_type: z.string().min(1).optional(),
    prompt: z.string().optional(),
    systemPrompt: z.string().optional(),
    description: z.string().optional(),
    role: z.string().optional(),
    loadSkills: z.array(z.string().min(1)).optional(),
    isLead: z.boolean().optional(),
  })
  .refine(
    (m) => Boolean(m.subagent_type) !== Boolean(m.category),
    "Each member requires exactly one explicit OMO category or subagent_type.",
  );
const specInput = z.strictObject({
  name: z.string().trim().min(1),
  description: z.string().optional(),
  leadAgentId: z.string().optional(),
  lead: member.optional(),
  members: z.array(member).min(1).max(8),
});

export function teamSpec(raw: unknown, role: string, s: Settings) {
  const input = specInput.parse(
    typeof raw === "string" ? JSON.parse(raw) : raw,
  );
  const caller = AGENT_ELIGIBILITY_REGISTRY[role];
  if (!caller || caller.verdict === "hard-reject" || !activeRole(s, role))
    throw Error("Ineligible OMO team lead.");
  const spec = TeamSpecSchema.parse(
    normalizeTeamSpecInput(input, {
      callerTeamLead: { agentTypeId: role, isEligibleForTeamLead: true },
    }),
  );
  validateTeam(spec);
  if (spec.members.length > (s.teamMode?.maxMembers ?? 8))
    throw Error("Team member limit exceeded (including the lead).");
  const offset = spec.members.length - input.members.length;
  const members = spec.members.map((m, index) => {
    const lead = m.name === spec.leadAgentId;
    const original =
      index < offset ? input.lead : input.members[index - offset];
    const target = lead ? role : (m.subagent_type ?? "sisyphus-junior");
    const category = lead ? undefined : m.category;
    if (
      !(lead ? activeRole(s, target) : auxiliaryRole(s, target, true)) ||
      (category && !activeCategory(s, category))
    )
      throw Error(
        "Unknown or disabled OMO member route: " + (category ?? target),
      );
    if (
      !lead &&
      AGENT_ELIGIBILITY_REGISTRY[target]?.verdict === "conditional" &&
      s.roles[target]?.permission?.teammate !== "allow"
    )
      throw Error("Explicit teammate permission required for " + target);
    return {
      lead,
      name: m.name,
      role: target,
      category,
      loadSkills: original?.loadSkills ?? [],
      prompt:
        m.prompt ??
        original?.systemPrompt ??
        original?.description ??
        "Work on the assigned team task and report findings to the lead.",
    };
  });
  return { name: spec.name, members, lead: spec.leadAgentId };
}
export function namedTeams(s: Settings) {
  return (s.teamMode?.teams ?? []).map(
    ({ scope = "user", members, ...spec }) => ({
      scope,
      spec: {
        ...spec,
        members: members.map(({ subagentType, ...m }) => ({
          ...m,
          subagent_type: subagentType,
        })),
      },
    }),
  );
}
