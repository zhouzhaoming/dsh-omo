import {
  activeCategory,
  auxiliaryRoles,
  categoryIds,
  LABELS,
  planAlias,
  ROLE_DESCRIPTIONS,
  type Settings,
} from "../config.ts";
import {
  agentDescriptions,
  agentMetadata,
  categoryCallerGuidance,
  categoryDescriptions,
} from "@dsh-omo/upstream";

// Keep the model's dynamic prompt and the native tool's directory in sync.
// A user-defined "plan" owns that name even when the built-in alias is off.
export function delegationCatalog(s: Settings, parent: string) {
  const alias = planAlias(s);
  const available = auxiliaryRoles(s)
    .filter(
      (id) =>
        parent !== "prometheus" ||
        (id !== "prometheus" && !(alias && id === "plan")),
    )
    .map((name) => {
      const plan = alias && name === "plan";
      const description = plan
        ? "Consult Prometheus for a plan. No implementation or file changes."
        : s.roles[name]?.description?.trim() ||
          agentDescriptions[name] ||
          ROLE_DESCRIPTIONS[name] ||
          name;
      return {
        name,
        description,
        metadata: agentMetadata[name] ?? {
          category: "utility",
          cost: "FREE",
          triggers: [],
          useWhen: [],
          avoidWhen: [],
        },
      };
    });
  const categories = available.some((a) => a.name === "sisyphus-junior")
    ? categoryIds(s)
        .filter((id) => activeCategory(s, id))
        .map((name) => ({
          name,
          description:
            s.categories[name]?.description?.trim() ||
            categoryDescriptions[name] ||
            name,
          model: s.categories[name]?.model?.model,
        }))
    : [];
  return { available, categories };
}

type Catalog = ReturnType<typeof delegationCatalog>;

// Keep implementation guidance scoped to implementation.
// This is model guidance, never a rewrite of the requested route.
export function delegationPolicy(
  { available, categories }: Catalog,
  allowWriting = true,
) {
  const has = (name: string) =>
    available.some(
      (a) => a.name === name && a.description === agentDescriptions[name],
    );
  return [
    "Decide per assignment by its actual output. Check enabled specialists first, including custom roles. Use subagent_type for a matching specialist. Follow explicit user choices and scope restrictions. The current subagent directory takes precedence over examples.",
    has("librarian") &&
      'External evidence (official documentation, public products, releases, remote source, usage examples): use subagent_type="librarian". For broad research split sources or topics across independent Librarians in parallel. Ask for links, dates and supported facts.',
    has("explore") &&
      'Local repository discovery: use subagent_type="explore" for independent code paths. Skip local exploration for public-only research.',
    has("oracle") &&
      "Consult oracle for difficult architecture, debugging or trade-offs when evidence is available. Simple fact collection does not require consultation.",
    categories.length > 0 &&
      "Only then consider a category for work without a matching specialist. Implementation decomposition rules apply to implementation only. Research stays research during evidence collection. Effort, the word deep, or the number of products alone never justifies a reasoning or cross-system implementation category.",
    allowWriting &&
      categories.some((c) => c.name === "writing") &&
      'Reassess the deliverable after research. For substantial reports, READMEs, manuals, articles or multi-source summaries, delegate drafting once via subagent with category="writing" and run_in_background=false. Keep short answers and small edits local. Honor user restrictions. Validate facts and settle conclusions first. Pass a brief, source references or authorized paths, key claims with citations, target and checks. Avoid full transcripts or duplicate research. Have one writer save the file and return only its path, summary, checks and gaps. Verify the artifact and spot-check claims. Request fixes via session_id. Do not rewrite or echo the draft unless requested.',
  ]
    .filter(Boolean)
    .join("\n");
}

export function delegationToolText(
  { available, categories }: Catalog,
  limit: number,
) {
  const agents = available.map((a) => `- ${a.name}: ${a.description}`);
  const groups = categories.map((c) =>
    [`- ${c.name}: ${c.description}`, categoryCallerGuidance[c.name]]
      .filter(Boolean)
      .join("\n  "),
  );
  return [
    "Delegate to a fixed OmO auxiliary agent or task category. Choose exactly one of subagent_type, category or session_id. Active child limit: " +
      limit +
      ".",
    "Direct agents (subagent_type). Check for a specialist match before choosing a category.",
    ...agents,
    ...(groups.length
      ? [
          "Categories (category) spawn Sisyphus-Junior with the category model and prompt. Apply these selection gates only after checking specialists:",
          ...groups,
        ]
      : ["No task categories are enabled."]),
    "For incomplete work or follow-up questions, continue the same direct child with session_id and omit both routes and skills. Use a concise description and detailed instructions with the goal, scope, evidence and acceptance criteria.",
  ].join("\n");
}

export function delegationLabel(
  s: Settings,
  role: string,
  category: string | undefined,
  description: string,
) {
  const parts = [s.roles[role]?.name || LABELS[role] || role];
  if (category)
    parts.push(s.categories[category]?.name || LABELS[category] || category);
  return [...parts, description].join(" · ");
}
