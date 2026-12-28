import { homedir } from "node:os";
import { createRequire } from "node:module";
import {
  join,
  dirname,
  basename,
  isAbsolute,
  normalize,
  resolve,
} from "node:path";
import { createHash, randomUUID } from "node:crypto";
import type { WorkspaceFS } from "./files.ts";

// This is advice and receipt tracking, never permission to write a file.
export function desktopRequested(task: string) {
  return (
    !/(?:不要|禁止|不用|不必|别|不能|无需|暂不|不允许|不得|do not|don't|never)[^，。;；\n]{0,20}(?:桌面|desktop)|假设|如果|示例|提示词|[?？]/i.test(
      task,
    ) &&
    /(?:放[在到入]|存[在到入]|保存至|写[至入到]|输出[到至]|导出[到至]|拷[至到]|复制[到至]|交付[至到])\s*(?:我(?:的)?|当前用户的?|电脑的?|系统的?)?桌面|\b(?:save|put|copy|write|export)\b.{0,80}\b(?:to|on|into)\s+(?:(?:my|the)\s+)?desktop\b/i.test(
      task,
    )
  );
}

function desktopPath() {
  // Electron knows about redirected Windows desktops. CLI hosts may only
  // have a conventional directory, which is a candidate, not a known folder.
  if (
    process.versions.electron &&
    (process as NodeJS.Process & { type?: string }).type === "browser"
  ) {
    try {
      const path = createRequire(import.meta.url)("electron").app.getPath(
        "desktop",
      );
      if (typeof path === "string" && isAbsolute(path))
        return { path, known: true };
    } catch {
      /* a host can run without Electron's app API */
    }
  }
  const home = homedir();
  if (isAbsolute(home)) return { path: join(home, "Desktop"), known: false };
}

const key = (path: string) =>
  process.platform === "win32"
    ? normalize(path).toLowerCase()
    : normalize(path);
type Args = Record<string, unknown>;
type NativeCall = (
  id: string,
  name: "read" | "write",
  args: Args,
) => Promise<{
  value?: {
    lines?: { number: number; text: string }[];
    offset?: number;
    totalLines?: number;
    after?: string;
  };
  error?: string;
}>;
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const textVersion = (s: string) =>
  digest(s.replace(/\r\n/g, "\n").replace(/\n$/, ""));
const failed =
  /access denied|permission denied|file access denied|approval (?:denied|rejected)|EACCES|EPERM|拒绝|无权限|权限不足/i;
const transient = /timed? out|timeout|ETIMEDOUT|temporarily unavailable|超时/i;

export class FileDelivery {
  private cwd = "";
  private target?: string;
  private known = false;
  private receipts = new Map<
    string,
    { digest?: string; raw?: string; checked: boolean; version: number }
  >();
  private failures = new Map<string, number>();
  private next = 0;
  private announced = false;
  private pending = false;
  private blocked = 0;
  private saved = false;
  private transferring?: string;
  private approvalFor?: number;
  private attempted = new Set<number>();
  private readonly requested: boolean;
  constructor(requested: boolean) {
    this.requested = requested;
  }
  async prepare(
    fs: WorkspaceFS | undefined,
    cwd: string,
    signal: AbortSignal,
    local: boolean,
    folder = desktopPath,
  ) {
    if (!this.requested || this.announced) return;
    this.announced = true;
    this.cwd = cwd;
    if (!fs || !local || !isAbsolute(cwd)) return;
    try {
      const candidate = folder();
      if (!candidate || !isAbsolute(candidate.path)) return;
      const dir = await fs.resolve(candidate.path, { cwd, signal });
      if ((await fs.stat(dir, signal))?.type !== "directory") return;
      this.target = candidate.path;
      this.known = candidate.known;
    } catch {
      signal.throwIfAborted();
    }
  }
  private path(value: unknown) {
    if (typeof value !== "string" || !value || !this.cwd) return;
    return key(resolve(this.cwd, value));
  }
  private onTarget(path: string) {
    return !!this.target && key(dirname(path)) === key(this.target);
  }
  guide(canTransfer = false) {
    if (!this.requested) return "";
    const destination = this.target
      ? (this.known
          ? "OS desktop"
          : "Existing conventional desktop directory (check redirection if uncertain)") +
        " = " +
        JSON.stringify(this.target)
      : "Desktop not resolved. Use a permitted native known-folder lookup once if available.";
    return (
      destination +
      " Never guess accounts or scan user profiles. This is not a permission grant. Keep paths out of public queries. " +
      (canTransfer && this.target
        ? "For a new Markdown/text document, stage one file under an unused name in the workspace. Preserve earlier reports even on the same topic. The lead can then call omo_deliver with the saved path. This composes native DSH file operations without a shell, verifies the copy and preserves existing files. "
        : "") +
      "One author saves once. If the destination is restricted, stage in the workspace. Transfer the saved file via an authorized native copy without overwrite, then verify the destination and matching version. Never generate another full write to move it. A present card is not delivery to the desktop. If blocked, present the local file and explicitly report the missing delivery."
    );
  }
  private attempt(name: string, args: Args) {
    if (!this.requested) return;
    if (name === "write") {
      const file = this.path(args.file_path);
      if (!file || typeof args.content !== "string") return;
      return JSON.stringify([
        name,
        file,
        digest(args.content),
        args.sandbox_permissions || "default",
      ]);
    }
    if (name === "glob" && typeof args.pattern === "string")
      return JSON.stringify([name, this.path(args.path || "."), args.pattern]);
  }
  guard(name: string, args: Args, callId?: string) {
    if (!this.requested) return;
    const attempt = this.attempt(name, args);
    if (attempt && (this.failures.get(attempt) ?? 0) >= 2) {
      this.blocked++;
      return "相同操作已被拒绝或连续超时。请保留已保存的版本，报告具体阻塞，不要原样重试。";
    }
    if (
      name !== "write" ||
      typeof args.content !== "string" ||
      (callId && callId === this.transferring)
    )
      return;
    const file = this.path(args.file_path);
    if (!file || !this.onTarget(file)) return;
    const hash = textVersion(args.content);
    for (const [prior, record] of this.receipts)
      if (
        prior !== file &&
        basename(prior) === basename(file) &&
        record.digest === hash
      ) {
        this.blocked++;
        return "工作区已有相同文件。请使用 DSH 允许的文件复制或导出能力并验证目标，不要重写全文。无法复制时展示原件并报告未送达。";
      }
  }
  failure(name: string, args: Args, body: string) {
    const attempt = this.attempt(name, args);
    if (!attempt) return;
    if (failed.test(body)) {
      this.failures.set(attempt, 2);
      const deniedMode = body.match(
        /under (workspace-write|read-only) mode/i,
      )?.[1];
      if (deniedMode) {
        const same = this.attempt(name, {
          ...args,
          sandbox_permissions: deniedMode,
        });
        if (same) this.failures.set(same, 2);
      }
    } else if (transient.test(body))
      this.failures.set(attempt, (this.failures.get(attempt) ?? 0) + 1);
    else return;
    this.pending = true;
  }
  change(path: string, body?: string) {
    if (!this.requested) return;
    const file = this.path(path);
    if (!file) return;
    this.saved = true;
    this.receipts.set(file, {
      digest: body === undefined ? undefined : textVersion(body),
      raw: body === undefined ? undefined : digest(body),
      version: ++this.next,
      checked: false,
    });
    this.pending = true;
  }
  // Only the current request's own saved text is eligible. The model cannot
  // supply new contents or a destination. All I/O runs through DSH policies.
  async transfer(
    path: string,
    ask: boolean,
    fs: WorkspaceFS,
    signal: AbortSignal,
    invoke: NativeCall,
    active: () => boolean,
  ) {
    const source = this.path(path);
    const record = source && this.receipts.get(source);
    if (
      !this.requested ||
      !this.target ||
      !source ||
      !record ||
      !record.raw ||
      this.onTarget(source) ||
      !/\.(md|markdown|txt|csv)$/i.test(source) ||
      /[<>:"|?*\x00-\x1f]/.test(basename(source))
    )
      throw Error("只支持本次请求已保存的工作区 Markdown、TXT 或 CSV 文件。");
    const version = record.version;
    if (
      this.transferring ||
      (ask ? this.approvalFor !== version : this.attempted.has(version))
    )
      throw Error(
        "重复交付或当前版本无适用的 DSH 审批请求。保留原件，勿重试。",
      );
    const id = randomUUID();
    this.transferring = id;
    this.attempted.add(version);
    this.approvalFor = undefined;
    const check = () => {
      signal.throwIfAborted();
      if (!active() || this.receipts.get(source) !== record)
        throw Error("任务或文件版本变化，已停止交付。");
    };
    // Preserve filename case even when the platform uses case-insensitive keys.
    const dest = join(this.target, basename(path));
    try {
      check();
      const [root, src, folder, target] = await Promise.all(
        [this.cwd, resolve(this.cwd, path), this.target, dest].map((file) =>
          fs.resolve(file, { cwd: this.cwd, signal }),
        ),
      );
      if (
        !fs.contains(root, src) ||
        !fs.contains(folder, target) ||
        src.targetKey === target.targetKey ||
        key(target.targetKey) !== key(join(folder.targetKey, basename(dest))) ||
        (await fs.stat(src, signal))?.type !== "file" ||
        (await fs.stat(target, signal))
      )
        throw Error("源文件越界、目标已存在或无法确认路径，已保留原件。");
      const read = async (file: string) => {
        check();
        const r = await invoke(randomUUID(), "read", { file_path: file });
        const value = r.value;
        if (
          r.error ||
          !value ||
          value.offset !== 1 ||
          !Array.isArray(value.lines) ||
          value.totalLines !== value.lines.length ||
          !value.lines.every(
            (l, i) => l?.number === i + 1 && typeof l.text === "string",
          )
        )
          return;
        for (const eol of ["\n", "\r\n"]) {
          const body = value.lines.map((l) => l.text).join(eol);
          for (const text of [body, body + eol])
            if (text.trim() && digest(text) === record.raw) return text;
        }
      };
      const content = await read(resolve(this.cwd, path));
      if (!content)
        throw Error("原生读回与本次保存的版本不符或内容不完整，未交付。");
      check();
      const result = await invoke(id, "write", {
        file_path: dest,
        content,
        ...(ask
          ? {
              sandbox_permissions: "danger-full-access",
              justification:
                "仅将本次已保存的文档原样写入 " +
                JSON.stringify(dest) +
                "，不覆盖既有文件。",
            }
          : {}),
      });
      if (result.error) {
        if (
          !ask &&
          /sandbox: escalation available/i.test(result.error) &&
          /under workspace-write mode/i.test(result.error)
        ) {
          this.approvalFor = version;
          return "Desktop copy was NOT made. DSH offers a one-shot approval for this exact file. To ask via DSH call omo_deliver with the same file_path and request_approval=true once. Never retry a rejected approval.";
        }
        throw Error(
          "DSH 未允许或未完成桌面写入，请展示工作区原件并说明未送达，不要重试。",
        );
      }
      if (result.value?.after !== content || (await read(dest)) !== content)
        return "DSH 写入后无法核对完整版本，请标明未验证。不要重写。";
      return (
        "DSH 已写入并核对相同内容，可展示目标文件：" + JSON.stringify(dest)
      );
    } finally {
      this.transferring = undefined;
    }
  }
  readback(
    path: string,
    value?: {
      offset: number;
      totalLines: number;
      lines: { text: string; number: number }[];
    },
  ) {
    if (
      !this.requested ||
      !value ||
      value.offset !== 1 ||
      !Array.isArray(value.lines) ||
      value.totalLines !== value.lines.length ||
      !value.lines.every(
        (l, i) => l?.number === i + 1 && typeof l.text === "string",
      )
    )
      return;
    const file = this.path(path);
    if (!file) return;
    const version = textVersion(value.lines.map((l) => l.text).join("\n"));
    const record = this.receipts.get(file);
    if (record) record.checked = record.digest === version;
    else if (this.onTarget(file) && this.receipts.size) {
      // A destination read proves a copy only when the observed content matches.
      for (const [prior, source] of this.receipts) {
        if (
          !this.onTarget(prior) &&
          basename(prior) === basename(file) &&
          source.digest === version
        ) {
          this.receipts.set(file, { ...source, checked: true });
          this.pending = true;
          break;
        }
      }
    }
  }
  notice() {
    if (!this.pending) return "";
    this.pending = false;
    const files = [...this.receipts].slice(-4).map(([path, f]) => ({
      path,
      revision: f.version,
      desktop: this.onTarget(path),
      matchingText: f.checked,
    }));
    return (
      "Delivery check: " +
      JSON.stringify(files) +
      ". Verify only outstanding requirements. For a native copy use its verified destination, not the staging receipt. No repeated full writes, guessed paths or permission retries after denial. Distinguish saved, verified and actually delivered. If still blocked offer the saved file with the exact limitation."
    );
  }
  summary() {
    if (!this.requested) return "";
    const target = [...this.receipts].filter(([file]) => this.onTarget(file));
    return (
      "桌面交付 · " +
      (this.saved ? "已观察到文件变更" : "未观察到文件变更") +
      "，目标目录" +
      (!this.target ? "未解析" : this.known ? "已确认" : "为常规路径") +
      "，目标文件 " +
      target.length +
      "，同版读回 " +
      target.filter(([, r]) => r.checked).length +
      "，拦截重复操作 " +
      this.blocked +
      " 次。外部复制以实际目标核验为准。"
    );
  }
}
