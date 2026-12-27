import type { Settings } from "../config";
type Expansion = { type: string; message: string };
type Detector = (text: string, ...rest: unknown[]) => unknown;

function matches(text: string, word: string): boolean {
  const value = word.trim();
  if (!value) return false;
  // The upstream patterns deliberately allow punctuation, including CJK punctuation.
  if (/^ulw$/i.test(value)) return /\bulw(?!-\w)\b/i.test(text);
  if (/^ultrawork$/i.test(value)) return /\bultrawork\b/i.test(text);
  const escaped = value.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
  return new RegExp(
    "(?<![\\p{L}\\p{N}_])" + escaped + "(?![\\p{L}\\p{N}_])",
    "iu",
  ).test(text);
}

export function expansions(
  raw: string,
  s: Settings,
  role: string,
  model: string | undefined,
  stopped: boolean,
  detect: Detector,
): Expansion[] {
  if (
    /^\s*(?:\/[a-z][\w-]*(?:\s|$)|\[SYSTEM DIRECTIVE:|<command-instruction>)/i.test(
      raw,
    ) ||
    s.disabledHooks?.includes("keyword-detector")
  )
    return [];
  raw = raw.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, "");
  const clean = raw
    .replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, "")
    .replace(/\x60[^\x60]*\x60/g, "");
  const words = s.keywords ?? [];
  const keyword = words.some((word) => matches(clean, word));
  // Omitted means unrestricted. An explicit [] disables even automatic ULW.
  const allowed = s.enabledExpansions ?? undefined;
  const manual = detect(
    raw,
    role,
    model,
    s.disabledKeywords,
    allowed,
  ) as Expansion[];
  // A replayed banner can itself mention other triggers (e.g. hyperplan).
  // Treat its entire body as generated text before resolving combinations.
  if (manual.some((item) => item.message.trim() && raw.includes(item.message.trim())))
    return [];
  const found = manual.filter(
    (item) => !item.type.includes("ultrawork") || keyword,
  );
  if (
    (keyword || (s.auto && !stopped)) &&
    !found.some((item) => item.type.includes("ultrawork"))
  ) {
    found.push(
      ...(detect(
        "ulw",
        role,
        model,
        s.disabledKeywords,
        allowed,
      ) as Expansion[]),
    );
  }
  if (role === "prometheus")
    return found.filter((item) => item.type === "team");
  if (found.some((item) => item.type === "hyperplan-ultrawork")) {
    return found.filter(
      (item) => item.type !== "hyperplan" && item.type !== "ultrawork",
    );
  }
  return found.filter((item) => !raw.includes(item.message.trim()));
}
