import { createHash } from "node:crypto";
import { constants, createReadStream, existsSync } from "node:fs";
import { access, realpath, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute } from "node:path";
import { Readable, type Writable } from "node:stream";
import type { Settings } from "../config.ts";
import {
  DEDUP_WINDOW_MS,
  hasNewCommentsOnly,
  extractApplyPatchEdits,
  runCommentChecker,
  sendAndCloseStdin,
} from "@dsh-omo/upstream";

// SHA-256 of the uncompressed v0.8.0 binaries, not the release archives.
const releases = new Map<string, readonly [number, string]>([
  [
    "win32-x64",
    [
      53182976,
      "ca6c8cd95784b4bd24db542019cc7e56067175d952f786e8c78851097009579d",
    ],
  ],
  [
    "darwin-x64",
    [
      53362404,
      "19110ef8339e820d8d4ffce34183f15172b6d7ab28d9a75a082d255571fcaa4e",
    ],
  ],
  [
    "darwin-arm64",
    [
      53626448,
      "e0af0bbfc88880fa3466c36a9cd308fb523db06ffacbabdd5cbecb003abaca5e",
    ],
  ],
  [
    "linux-x64",
    [
      53824128,
      "9c56f9aba193bb16f7cde6a91872661b52388f71a8d8a47623260c3ed4a6c805",
    ],
  ],
  [
    "linux-arm64",
    [
      53664944,
      "79c4e022563d1ea6d7dd928ec4a5c8c2246300d21c85c27c110f5d2f9770634e",
    ],
  ],
]);
export function checkerRelease(platform: NodeJS.Platform, arch: string) {
  const release = releases.get(platform + "-" + arch);
  if (!release) return;
  const [size, sha256] = release;
  return {
    name: platform === "win32" ? "comment-checker.exe" : "comment-checker",
    size,
    sha256,
  };
}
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
  const approved = checkerRelease(process.platform, process.arch);
  if (!approved) return;
  const resolved = await runtime.resolveExecutable(
    approved.name,
    undefined,
    signal,
  );
  const local = (path: string) =>
    process.platform === "win32"
      ? /^[A-Za-z]:\\.*\\comment-checker\.exe$/i.test(path)
      : isAbsolute(path) && basename(path) === approved.name;
  if (!local(resolved)) return;
  const file = await realpath(resolved);
  if (!local(file)) return;
  const info = await stat(file);
  if (!info.isFile() || info.size !== approved.size) return;
  if (process.platform !== "win32") await access(file, constants.X_OK);
  const digest = createHash("sha256");
  for await (const block of createReadStream(file, { signal }))
    digest.update(block);
  return digest.digest("hex") === approved.sha256 ? file : undefined;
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
