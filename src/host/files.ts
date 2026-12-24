import { realpathSync, statSync } from "node:fs";
import { relative, resolve, isAbsolute, sep } from "node:path";

type Target = { targetKey: string; displayPath: string };
export interface WorkspaceFS {
  resolve(
    path: string,
    options: { cwd: string; signal?: AbortSignal },
  ): Promise<Target>;
  stat(
    path: Target,
    signal?: AbortSignal,
  ): Promise<{ type: string; size?: number } | undefined>;
  contains(parent: Target, child: Target): boolean;
  listDir(
    dir: Target,
    signal?: AbortSignal,
  ): Promise<{ type: string; target: Target; name: string; size?: number }[]>;
  readText(target: Target, signal?: AbortSignal): Promise<string>;
}

const inside = (file: string, dir: string) => {
  const path = relative(dir, file);
  return !isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep);
};
// Permission is local to the mounted role. DSH still owns file access and approvals.
// Only inspect metadata after native approval. Never read file contents here.
function existing(workspace: string, file: unknown) {
  if (!workspace || typeof file !== "string" || !file) return;
  const abs = resolve(workspace, file);
  if (!inside(abs, workspace)) return;
  try {
    const root = realpathSync.native(workspace);
    const path = realpathSync.native(abs);
    if (!inside(path, root)) return;
    const m = statSync(path, { bigint: true });
    if (!m.isFile()) return;
    return {
      path,
      version: [m.dev, m.ino, m.size, m.ctimeNs, m.mtimeNs].join("-"),
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
}
export class ReadPermissions {
  private readonly versions = new Map<string, string>();
  read(cwd: string, file: unknown) {
    const entry = existing(cwd, file);
    if (!entry) return;
    this.versions.delete(entry.path);
    if (this.versions.size >= 1024)
      this.versions.delete(this.versions.keys().next().value!);
    this.versions.set(entry.path, entry.version);
  }
  check(cwd: string, file: unknown) {
    let entry;
    try {
      entry = existing(cwd, file);
    } catch {
      return "Cannot verify the existing file. Read it with the native read tool first.";
    }
    if (!entry) return;
    const seen = this.versions.get(entry.path);
    this.versions.delete(entry.path);
    if (seen !== entry.version)
      return "Cannot overwrite an existing file before reading its current version in this session. Use read first, then prefer edit for targeted changes.";
  }
}
