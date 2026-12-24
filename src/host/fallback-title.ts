import type { ModelSelection } from "../config.ts";

// Updating through DSH's rename() would turn a generated title into a pinned
// user rename. Keep user-authored titles and the native title provider intact.
export function fallbackTitle(title: string, selection: ModelSelection) {
  const base =
    title.replace(/\s*\[fallback:[^\]]+\]$/i, "").trim() || "Session";
  const label =
    selection.provider +
    "/" +
    selection.model +
    (selection.reasoningEffort ? " " + selection.reasoningEffort : "");
  if (/[\[\]\u0000-\u001f]/.test(label)) return;
  return base + " [fallback: " + label + "]";
}

export function annotateFallback(
  session: any,
  titles: any,
  selection: ModelSelection,
) {
  const snapshot = titles?.get(session);
  if (!snapshot || snapshot.source.kind === "user") return;
  const title = fallbackTitle(snapshot.title, selection);
  if (!title || title === snapshot.title) return;
  session.append("session/title", {
    title,
    messageSeqs: [...snapshot.messageSeqs],
    source: { kind: "provider", provider: "dsh-omo" },
  });
}
