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
export function delegationCatalog(
  s: Settings,
  parent: string,
  restrictions: {
    offlineOnly?: boolean;
    solo?: boolean;
    planning?: boolean;
  } = {},
) {
  const alias = planAlias(s);
  const available = auxiliaryRoles(s)
    .filter(
      (id) =>
        !restrictions.solo &&
        !(restrictions.offlineOnly && id === "librarian") &&
        (parent !== "prometheus" ||
          (id !== "prometheus" && !(alias && id === "plan"))),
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
  const categories =
    !restrictions.planning &&
    available.some((a) => a.name === "sisyphus-junior")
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
    "Choose the shortest reliable route before bulk reads. Keep small, already understood work local. Give one owner a complete outcome (read, implement, check, repair). Split only independent scopes with distinct evidence, overlap independent work, and wait for prerequisites. Check enabled specialists first, including custom roles. Use subagent_type for a matching specialist. Follow user choices and restrictions. This directory supersedes examples.",
    has("librarian") &&
      'External evidence (official documentation, public products, releases, remote source, usage examples): use subagent_type="librarian". For broad research split sources or topics across independent Librarians in parallel. Ask for links, dates and supported facts.',
    has("explore") &&
      'Use subagent_type="explore" for local code paths or selective document discovery. Start with filenames, headings and symbols. Have Explore extract Word text and spreadsheet data and return relevant sections, source locations and gaps. Skip local exploration for public-only research.',
    has("multimodal-looker") &&
      'Use subagent_type="multimodal-looker" for scanned pages, diagrams, charts and layout. Give it paths and targeted pages or ranges to inspect directly, especially when your model cannot see images. Keep text extraction with the source owner.',
    has("oracle") &&
      "Consult oracle for difficult architecture, debugging or trade-offs when evidence is available. Simple fact collection does not require consultation.",
    categories.length > 0 &&
      "Only then consider a category for work without a matching specialist. Implementation decomposition rules apply to implementation only. Research stays research during evidence collection. Effort, the word deep, or the number of products alone never justifies a reasoning or cross-system implementation category.",
    allowWriting &&
      categories.some((c) => c.name === "writing") &&
      'Reassess the deliverable after research. For substantial reports or multi-source summaries use subagent with category="writing" and run_in_background=false once. Keep short answers and small edits local. For a known collection, hand off before reading bodies. For research, resolve key disagreements first. Pass source references or authorized paths, concise findings, target and checks. One author saves, self-checks and returns path, summary and gaps. Spot-check claims, use session_id for fixes. Never redraft a saved result.',
    allowWriting &&
      "For parallel development agree on interfaces first. Declare disjoint write_scopes per writer. Serialize shared files, generators and integration tests. Verify changed behavior on the final revision. Reuse native checks and report failures, skipped checks and blockers.",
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
    "Use one owner per independent source. With a shared directory, enumerate immediate entries once to map business labels to real paths. Put exact file or subfolder boundaries in prompts. A separate reviewer should receive selected evidence and check concrete discrepancies only. Reuse delivered Word/Excel conversions and request visual help only for still-unreadable material.",
    "The top-level job is index 0. Start parallel at job 1. For corrections resume the owner with session_id and the specific gap. Its own result is already in context: never send it back in inputs. Supply only authorized evidence from OTHER workers. After a revision return a consolidated correction that preserves still-valid evidence.",
    ...agents,
    ...(groups.length
      ? [
          "Categories (category) spawn Sisyphus-Junior with the category model and prompt. Apply these selection gates only after checking specialists:",
          ...groups,
        ]
      : ["No task categories are enabled."]),
    "Foreground parallel accepts new jobs. When only some evidence is required, use after:[0] on a sibling to start it after job 0, without waiting for unrelated jobs. Never share unrelated/private evidence or start a final writer before resolving its prerequisites.",
    'For a later child or continuation, explicitly select only needed results with inputs:[{"ref":"<copy handoff.ref>","revision":1,"items":["A1","A3"]}]. Use actual revision. Sections follow ## headings in order, including any preamble. Omit items for all. Limit 24000 serialized characters. Pass conflicts with evidence, keep internal material out of web searches. Reuse these results before messaging or waking another agent.',
    "Omit both routes and skills on resume. For a new receiver, references in prose do not grant access. Attach inputs in that same call.",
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
