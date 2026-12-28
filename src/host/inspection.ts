import type { WorkspaceFS } from "./files.ts";

export const measurementGuide =
  "Keep a unit and scope with each total. Count occurrences and distinct groups separately, including groups with zero or multiple matches. Reconcile partitions only in the same unit. When a claim is ambiguous, give both measures or flag the missing one. Preserve these distinctions in handoffs, corrections and the saved output.";

// A successful shell exit can include non-terminating errors. Do not parse
// arbitrary stdout into trusted facts. Return a static cue, never shell text.
export function aggregateCheck(name: string, command: unknown, body: string) {
  if (!/^(?:pwsh|bash|shell|exec_command)$/.test(name) ||
      typeof command !== "string" ||
      !/(?:\.count\b|\b(?:measure-object|group-object|sort-object\s+-unique|wc\s+-\w*l\b|uniq\b|count\s*\(|len\s*\())/i.test(command))
    return;
  const suspect = /(?:^|\n)\s*(?:\+\s*(?:CategoryInfo|FullyQualifiedErrorId)\s*:|Traceback \(most recent call last\)|[^\n]{0,150}: (?:Permission denied|Access is denied|No such file or directory))/i.test(body);
  return {
    suspect,
    message: suspect
      ? "The counting command reported diagnostics despite a successful exit. Check whether enumeration or aggregation failed before accepting zeros or totals. Confirm only the affected scope with an independent check or mark it unknown."
      : measurementGuide,
  };
}

// DSH glob returns files. A workspace inventory needs a directory listing,
// including directories which have no matching files. Never follow links.
export async function directoryPage(
  fs: Pick<WorkspaceFS, "contains" | "resolve" | "listDir">,
  cwd: string,
  path: string,
  offset: number,
  signal: AbortSignal,
  childFileSuffix?: string,
) {
  signal.throwIfAborted();
  if (
    !cwd ||
    !path.trim() ||
    path.length > 1024 ||
    /^(?:[\\/~]|[a-z]:)|(?:^|[\\/])\.\.(?:[\\/]|$)|[\0-\x1f:*?]/i.test(path) ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) throw Error("Use a workspace-relative directory and a nonnegative offset.");
  if (childFileSuffix !== undefined &&
      (typeof childFileSuffix !== "string" ||
       !/^\.[\p{L}\p{N}_.+-]{1,63}$/u.test(childFileSuffix)))
    throw Error("Use a literal file suffix such as .ts without a wildcard.");
  const root = await fs.resolve(".", { cwd, signal });
  const target = await fs.resolve(path, { cwd, signal });
  if (target.targetKey !== root.targetKey && !fs.contains(root, target))
    throw Error("Directory is outside the current workspace.");
  signal.throwIfAborted();
  const entries = await fs.listDir(target, signal);
  signal.throwIfAborted();
  const counts = { directories: 0, files: 0, other: 0 };
  const list = entries.map(({ name, type }) => {
    const key = type === "directory" ? "directories" :
      type === "file" ? "files" : "other";
    counts[key]++;
    return { name, type };
  }).sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
  const page = list.slice(offset, offset + 100);
  const next = offset + page.length;
  // Count occurrences and groups in one pass over the same sample. Bound
  // enumeration to this page of immediate children. Missing is not zero.
  let grouped;
  if (childFileSuffix) {
    const suffix = childFileSuffix.toLowerCase();
    let files = 0, matched = 0, inspected = 0, unknown = 0;
    const groups = [];
    for (const entry of page) {
      if (entry.type !== "directory") continue;
      signal.throwIfAborted();
      const name = entry.name;
      let count: number | null = null;
      try {
        if (!name || /[\\/:\0]/.test(name) || name === "." || name === "..")
          throw Error("Unexpected directory entry.");
        const dir = await fs.resolve(path + "/" + name, { cwd, signal });
        if (dir.targetKey === target.targetKey || !fs.contains(target, dir))
          throw Error("Out of scope.");
        const children = await fs.listDir(dir, signal);
        signal.throwIfAborted();
        count = children.filter(e =>
          e.type === "file" && e.name.toLowerCase().endsWith(suffix)).length;
        inspected++;
        files += count;
        if (count) matched++;
      } catch {
        signal.throwIfAborted();
        unknown++;
      }
      // Exceptions suffice to reconstruct the distribution.
      if (count !== 1) groups.push({ name, matchingFiles: count });
    }
    grouped = {
      scope: "direct files in child directories on this page only, case insensitive, no links or deeper descendants",
      suffix: childFileSuffix,
      complete: offset === 0 && next === list.length && unknown === 0,
      inspectedDirectories: inspected, unknownDirectories: unknown,
      matchingFiles: files, directoriesWithMatches: matched,
      directoriesWithoutDirectMatches: inspected - matched,
      exceptionsToOneMatch: groups,
    };
  }
  return JSON.stringify({
    scope: "direct entries visible to DSH, including dot names",
    total: list.length, ...counts, offset, entries: page,
    nextOffset: next < list.length ? next : null,
    grouped,
  });
}

interface Paths {
  shape?: unknown;
  paths?: unknown;
  truncated?: unknown;
  total?: unknown;
}

// Use native metadata only. Counting lines in rendered output includes spill
// warnings, display caps and filenames that might themselves contain newlines.
export function pathCounts(meta: Paths | undefined) {
  if (
    meta?.shape !== "paths" || !Array.isArray(meta.paths) ||
    !meta.paths.every((s) => typeof s === "string" && s.length) ||
    typeof meta.total !== "number" || !Number.isSafeInteger(meta.total) ||
    meta.total < meta.paths.length || typeof meta.truncated !== "boolean"
  ) return;
  const parents = new Set(meta.paths.map((s: string) => {
    const i = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
    return i < 0 ? "." : s.slice(0, i);
  }));
  const complete = !meta.truncated && meta.paths.length === meta.total;
  return { matches: meta.total, visible: meta.paths.length, parents: parents.size, complete };
}

export function countNote(count: NonNullable<ReturnType<typeof pathCounts>>) {
  if (!count.matches)
    return "0 matching files. Directory existence, hidden entries and emptiness remain unknown.";
  if (!count.complete)
    return `${count.matches} file matches reported, ${count.visible} shown. Partial listing. Do not extrapolate directory totals.`;
  return `${count.matches} file matches across ${count.parents} distinct immediate parent paths. Other directories may exist.`;
}
