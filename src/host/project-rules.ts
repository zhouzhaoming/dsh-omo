import { dirname, join, relative, resolve, isAbsolute, sep } from "node:path";
import {
  PROJECT_MARKERS,
  EXCLUDED_DIRS,
  RULE_EXTENSIONS,
  GITHUB_INSTRUCTIONS_PATTERN,
  PROJECT_RULE_SUBDIRS,
  parseFrontmatter,
  createContentHash,
  shouldApplyRule,
  sortCandidates,
  getApplyPatchTargetPaths,
  appendInjectedRulesToOutput,
} from "@dsh-omo/upstream";
import type { WorkspaceFS } from "./files.ts";
type RuleFile = {
  source: string;
  realPath: string;
  relativePath: string;
  distance: number;
  isGlobal: false;
  file: string;
};
type Session = {
  id: string;
  surface: { nodes: Iterable<number> };
  eventAt(seq: number): any;
};
const standalone = ".github/copilot-instructions.md";
const dirs = PROJECT_RULE_SUBDIRS.filter(
  ([prefix]) => prefix !== ".omo" && prefix !== ".sisyphus",
);
const normalize = (name: string) => name.replaceAll("\\", "/");
function inside(dir: string, file: string) {
  const rel = relative(dir, file);
  return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}
export function rulePaths(
  name: string,
  args: Record<string, unknown>,
  meta?: unknown,
) {
  if (name === "apply_patch") return getApplyPatchTargetPaths(meta, args);
  if (
    ["read", "write", "edit", "multiedit"].includes(name) &&
    typeof args?.file_path === "string"
  )
    return [args.file_path];
  return [];
}

// DSH supplies AGENTS.md and CLAUDE.md itself. The additional glob-based
// rules are local project material, never grants of permissions or tools.
export class ProjectRules {
  private readonly paths = new Set<string>();
  private readonly hashes = new Set<string>();
  private readonly scans = new Map<
    string,
    { root: string; items: RuleFile[] }
  >();
  private restored = false;
  reset() {
    this.scans.clear();
    this.paths.clear();
    this.hashes.clear();
    this.restored = true;
  }
  private restore(session: Session) {
    if (this.restored) return;
    this.restored = true;
    for (const n of session.surface.nodes) {
      const e = session.eventAt(n);
      if (e?.type !== "user/message") continue;
      const msg = e.data.message ?? e.data;
      if (
        msg.source?.kind !== "dsh-omo" ||
        msg.source?.summary !== "OMO · 项目规则"
      )
        continue;
      for (const b of msg.content ?? []) {
        if (b.type !== "text") continue;
        const name = /^\[Rule: ([^\r\n]+)\]\n\[Match: [^\r\n]*\]\n/.exec(
          b.text,
        );
        if (name) {
          this.paths.add(name[1]);
          this.hashes.add(createContentHash(b.text.slice(name[0].length)));
        }
      }
    }
  }
  private async candidates(
    fs: WorkspaceFS,
    cwd: string,
    folder: string,
    signal: AbortSignal,
  ) {
    const cached = this.scans.get(folder);
    if (cached) return cached;
    const workspace = await fs.resolve(".", { cwd, signal });
    // Resolve links before every traversal, including marker lookups.
    const locate = async (path: string) => {
      try {
        const t = await fs.resolve(path, { cwd, signal });
        if (!fs.contains(workspace, t)) return;
        const info = await fs.stat(t, signal);
        if (info) return { t, ...info };
      } catch {
        signal.throwIfAborted();
      }
    };
    const parents: string[] = [];
    for (let dir = folder; inside(cwd, dir); dir = dirname(dir)) {
      parents.push(dir);
      if (dir === cwd || dirname(dir) === dir) break;
      if (
        (
          await Promise.all(PROJECT_MARKERS.map((m) => locate(join(dir, m))))
        ).some(Boolean)
      )
        break;
    }
    const root = parents.at(-1) ?? cwd;
    const boundary = await fs.resolve(root, { cwd, signal });
    const items: RuleFile[] = [];
    const scanned = new Set<string>();
    const add = (
      file: string,
      realPath: string,
      source: string,
      distance: number,
    ) => {
      // A workspace may contain projects with identical local rule names.
      const relativePath = normalize(relative(cwd, file));
      if (!/[\r\n]/.test(relativePath))
        items.push({
          file,
          realPath,
          source,
          relativePath,
          distance,
          isGlobal: false,
        });
    };
    const collect = async (dir: string, source: string, distance: number) => {
      const node = await locate(dir);
      if (
        node?.type !== "directory" ||
        !fs.contains(boundary, node.t) ||
        scanned.has(node.t.targetKey) ||
        scanned.size >= 128
      )
        return;
      scanned.add(node.t.targetKey);
      let entries;
      try {
        entries = await fs.listDir(node.t, signal);
      } catch {
        signal.throwIfAborted();
        return;
      }
      for (const e of entries) {
        if (items.length >= 256) break;
        if (
          !e.name ||
          /[\\/\r\n]/.test(e.name) ||
          e.name === ".." ||
          e.name === "." ||
          !fs.contains(boundary, e.target)
        )
          continue;
        const path = join(dir, e.name);
        if (e.type === "directory" && !EXCLUDED_DIRS.has(e.name))
          await collect(path, source, distance);
        else if (
          e.type === "file" &&
          (source === ".github/instructions"
            ? GITHUB_INSTRUCTIONS_PATTERN.test(e.name)
            : RULE_EXTENSIONS.some((ext) => e.name.endsWith(ext)))
        )
          add(path, e.target.targetKey, source, distance);
      }
    };
    for (const [distance, parent] of parents.entries()) {
      for (const [top, sub] of dirs)
        await collect(join(parent, top, sub), top + "/" + sub, distance);
    }
    const single = await locate(join(root, standalone));
    if (single?.type === "file" && fs.contains(boundary, single.t))
      add(join(root, standalone), single.t.targetKey, standalone, 0);
    const scan = { root, items: sortCandidates(items) };
    if (this.scans.size >= 64)
      this.scans.delete(this.scans.keys().next().value!);
    this.scans.set(folder, scan);
    return scan;
  }
  async inject(
    fs: WorkspaceFS,
    cwd: string,
    session: Session,
    files: string[],
    signal: AbortSignal,
  ) {
    this.restore(session);
    let remaining = 12000;
    const output: string[] = [];
    for (const path of files.slice(0, 64)) {
      const absolute = resolve(cwd, path);
      if (!inside(cwd, absolute) || absolute === cwd || !remaining) continue;
      try {
        const base = await fs.resolve(".", { cwd, signal });
        const touched = await fs.resolve(absolute, { cwd, signal });
        if (!fs.contains(base, touched)) continue;
        const { root, items } = await this.candidates(
          fs,
          cwd,
          dirname(absolute),
          signal,
        );
        if (!items.length) continue;
        const boundary = await fs.resolve(root, { cwd, signal });
        if (!fs.contains(base, boundary) || !fs.contains(boundary, touched))
          continue;
        for (const candidate of items) {
          const { realPath, source, relativePath, distance, file } = candidate;
          if (this.paths.has(relativePath) || !remaining) continue;
          try {
            const t = await fs.resolve(file, { cwd, signal });
            if (t.targetKey !== realPath || !fs.contains(boundary, t)) continue;
            const info = await fs.stat(t, signal);
            if (
              info?.type !== "file" ||
              info.size === undefined ||
              info.size > 256 * 1024
            )
              continue;
            const raw = await fs.readText(t, signal);
            const { body, data, parseError } = parseFrontmatter(raw, {
              mode: "rule",
            });
            if (parseError || !body.trim() || body.includes("\0")) continue;
            const reason =
              source === standalone
                ? "copilot-instructions (always apply)"
                : shouldApplyRule(data, absolute, root).reason;
            if (!reason || /[\r\n]/.test(reason)) continue;
            const hash = createContentHash(body);
            if (this.paths.has(relativePath) || this.hashes.has(hash)) continue;
            this.paths.add(relativePath);
            this.hashes.add(hash);
            const out = { output: "" };
            await appendInjectedRulesToOutput(
              out,
              [{ relativePath, distance, content: body, matchReason: reason }],
              session.id,
              {
                truncate: async (_, text) => ({
                  result: text.slice(0, remaining),
                  truncated: text.length > remaining,
                }),
              },
            );
            remaining = Math.max(0, remaining - out.output.length);
            output.push(out.output.slice(2));
          } catch {
            signal.throwIfAborted();
          }
        }
      } catch {
        signal.throwIfAborted();
      }
    }
    return output;
  }
}
