import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable, type Writable } from "node:stream";
import type { Settings } from "../config.ts";
import {
  DEDUP_WINDOW_MS,
  hasNewCommentsOnly,
  extractApplyPatchEdits,
  runCommentChecker,
  sendAndCloseStdin,
} from "@dsh-omo/upstream";

// Only the official 0.8.0 Windows x64 release. No runtime download, shell,
// workspace command or legacy OmO directory lookup.
const approved =
  "ca6c8cd95784b4bd24db542019cc7e56067175d952f786e8c78851097009579d";
interface Runtime {
  resolveExecutable(
    name: string,
    env: undefined,
    signal: AbortSignal,
  ): Promise<string>;
  spawn(spec: {
    argv: readonly string[];
    cwd: string;
    signal: AbortSignal;
    graceMs: number;
    stdio: { stdin: "pipe"; stdout: "pipe"; stderr: "pipe" };
  }): {
    stdin: Writable;
    stdout: Readable;
    stderr: Readable;
    done: Promise<{ exitCode: number | null }>;
    terminate(): void;
  };
}
async function verified(runtime: Runtime, signal: AbortSignal) {
  if (process.platform !== "win32" || process.arch !== "x64") return;
  const resolved = await runtime.resolveExecutable(
    "comment-checker.exe",
    undefined,
    signal,
  );
  const local = /^[A-Za-z]:\\.*\\comment-checker\.exe$/i;
  if (!local.test(resolved)) return;
  const file = await realpath(resolved);
  if (!local.test(file)) return;
  const info = await stat(file);
  if (!info.isFile() || info.size !== 53182976) return;
  const digest = createHash("sha256");
  for await (const block of createReadStream(file, { signal }))
    digest.update(block);
  return digest.digest("hex") === approved ? file : undefined;
}
export function editsFor(
  tool: string,
  args: Record<string, unknown>,
  meta: unknown,
) {
  if (tool === "apply_patch") return extractApplyPatchEdits(meta, args);
  const path = args.filePath ?? args.file_path ?? args.path;
  const before = args.oldString ?? args.old_string ?? "";
  const after = args.newString ?? args.new_string;
  // The pinned hook checks newString only (a write with just content is skipped).
  if (
    !["edit", "write", "multiedit"].includes(tool) ||
    typeof path !== "string" ||
    !path ||
    typeof before !== "string" ||
    typeof after !== "string" ||
    !hasNewCommentsOnly(before, after)
  )
    return [];
  return [{ filePath: path, before, after }];
}
export class CommentChecks {
  private busy = false;
  private last = -Infinity;
  async after(
    runtime: Runtime | undefined,
    config: Settings["commentChecker"],
    session: string,
    cwd: string,
    tool: string,
    args: Record<string, unknown>,
    meta: unknown,
    signal: AbortSignal,
  ) {
    const patch = tool === "apply_patch";
    if (
      !runtime ||
      config?.enabled === false ||
      signal.aborted ||
      this.busy ||
      (!patch && Date.now() - this.last < DEDUP_WINDOW_MS)
    )
      return;
    this.busy = true;
    try {
      const edits = editsFor(tool, args, meta);
      if (!edits.length) return;
      const binaryPath = await verified(runtime, signal);
      if (!binaryPath) return;
      const warnings: string[] = [];
      if (!patch) this.last = Date.now();
      for (const edit of edits) {
        signal.throwIfAborted();
        const result = await runCommentChecker(
          {
            binaryPath,
            customPrompt: config?.customPrompt,
            hookInput: {
              session_id: session,
              tool_name: patch ? "Edit" : tool[0].toUpperCase() + tool.slice(1),
              transcript_path: "",
              cwd,
              hook_event_name: "PostToolUse",
              tool_input: {
                file_path: edit.filePath,
                old_string: edit.before,
                new_string: edit.after,
              },
            },
          },
          {
            existsSync,
            spawn(argv) {
              const child = runtime.spawn({
                argv,
                cwd: dirname(binaryPath),
                signal,
                graceMs: 1000,
                stdio: { stdin: "pipe", stdout: "pipe", stderr: "pipe" },
              });
              return {
                stdin: {
                  send: (input) => sendAndCloseStdin(child.stdin, input),
                },
                stdout: Readable.toWeb(
                  child.stdout,
                ) as ReadableStream<Uint8Array>,
                stderr: Readable.toWeb(
                  child.stderr,
                ) as ReadableStream<Uint8Array>,
                exited: child.done.then((r) => r.exitCode ?? -1),
                kill: () => child.terminate(),
              };
            },
          },
        );
        if (result.hasComments && result.message) warnings.push(result.message);
      }
      return warnings.join("\n\n");
    } catch {
      // A missing or failed optional checker cannot invalidate a successful edit.
      return;
    } finally {
      this.busy = false;
    }
  }
}
