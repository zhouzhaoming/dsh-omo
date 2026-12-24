import { createHash } from "node:crypto";
import { arch, cpus, platform, release } from "node:os";
import { hostShell } from "../host/platform.ts";

// The role, DSH permissions, tools and active mode supply the specific contract.
// Never infer a different contract or level of authority from a model name.
export const universalCore = `## Intent Gate
Identify the requested result, explicit constraints and observable success criteria. Distinguish explanation, investigation, planning and execution. For an assessment, deliver findings. For an authorized change, carry it through verification. Follow the current role, native DSH mode and user decisions.

## Working the Task
Use the evidence already available. Inspect relevant sources before making claims or edits. Resolve routine details from context. Ask only when a consequential choice remains unclear, required information is unavailable or authorization is needed.
Separate independent work from dependencies. Run independent checks together when useful. If delegation is available, choose specialists by expected output, give each a distinct scope, constraints and evidence requirements, and avoid overlapping writes. Reuse completed results and continue the same child for gaps. A step count alone does not justify planning or delegation.
Make the smallest complete change that addresses the cause. Follow existing conventions, protect unrelated work and avoid unrequested commits. Use only available tools. Respect the user's restrictions even when another route is technically possible.

## Verification
Check the actual result against the request. For code, run relevant tests and exercise the affected behavior where permitted. For research, check primary sources, dates and attribution. For analysis, test assumptions against boundary cases and contrary evidence. Verify material claims from delegates before relying on them.
On failure, identify the cause and change the approach. Never conceal an error or weaken a test. Stop when the criteria are met or the remaining work is genuinely blocked. Report the result, evidence and unresolved limits in the user's language. Never claim a tool ran or an agent completed without confirmation.`;

export const universalUlw = `<ultrawork-mode>
ULTRAWORK MODE ENABLED!
Announce activation once per conversation unless the combined Hyperplan banner or the requested output format takes precedence.

Carry the requested work through verification within the active role, scope, permissions and native DSH limits.
Identify the deliverables, evidence needed, dependencies and acceptance checks. Use planning for unresolved decisions or dependencies. Respect native plan approval.
When delegation is permitted, start at least two distinct native child sessions. Assign independent parts together, using more children when they add useful coverage. For a single problem split evidence gathering from an independent check. Match specialists or categories to the work, including multiple sessions of the same role where useful. Never fill a quota with duplicate work.
Give each child the goal, relevant context, exclusions and required evidence. Reserve dependent work until prerequisites are available. Follow the host's batch and completion protocol. Respect explicit restrictions and report any unmet delegation requirement.
Collect results, check critical claims independently and resolve contradictions. Resume a child for missing evidence instead of repeating successful work. Verify the combined deliverable and report failures, omissions and blockers honestly.
</ultrawork-mode>`;

// A resumed native session can still contain the previous, model-specific ULW
// expansion. Only replace the plugin-owned block, leaving Team/Hyperplan intact.
export function resumedExpansion(text: string | undefined, automatic: boolean) {
  if (!automatic) return text ?? "";
  if (!text) return universalUlw;
  return text.replace(/<ultrawork-mode>[\s\S]*?<\/ultrawork-mode>/g, () => universalUlw);
}

export const getNativePromptSource = () => "universal";

const workstation = [
  "- OS: " + platform() + " " + release(),
  "- Arch: " + arch(),
  "- CPU: " + (cpus()[0]?.model ?? "unknown"),
  "- Terminal: " + hostShell(),
].join("\n");

// Keep the editable OmO frame and identity fields compatible with saved templates.
// Only the data below the shared instructions depends on the selected model.
export function frameRole(model: string, role: string, refusalRule: string) {
  const slash = model.indexOf("/");
  const identity = {
    provider: slash < 0 ? "" : model.slice(0, slash),
    id: model.slice(slash + 1),
    preset: getNativePromptSource(),
  };
  const core = [
    universalCore,
    refusalRule,
    "<workstation>\n" + workstation + "\n</workstation>",
    "Model: " + JSON.stringify(identity),
  ].join("\n\n");
  const ref = createHash("sha256").update(core).digest("hex").slice(0, 16);
  return `<omo-model-core ref="${ref}">\n${core}\n</omo-model-core>\n\n${role}`;
}
