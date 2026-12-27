import { isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { type WorkspaceFS } from "./files.ts";
import { paths } from "./permissions.ts";
import { Delivery, networkAccess, type Worker } from "./delivery.ts";
import { assignmentKey, type InputRef, type Selection } from "./handoffs.ts";

type Fs = Pick<WorkspaceFS, "resolve" | "contains"> &
  Partial<Pick<WorkspaceFS, "stat">>;
type Target = Awaited<ReturnType<Fs["resolve"]>>;
export type Scope = { write_scopes?: string[]; resources?: string[] };
type Claim = {
  owner: string;
  root: string;
  files: Target[];
  resources: string[];
  opaque?: boolean;
};
type Assignment = Claim &
  Worker & {
    parent: string;
    request?: Delivery;
    key: string;
    declared: boolean;
    runId?: string;
    started: boolean;
    readOnly: boolean;
    offline: boolean;
    recovery?: boolean;
    fingerprint?: string;
    selection?: Selection;
  };
type RunEvent = {
  id: string;
  parentSessionId: string;
  runId: string;
  stopReason: string;
  lastAssistantMessage?: unknown;
};
type Call = Parameters<typeof paths>[0];
const changes =
  /^(?:write|edit|write_file|edit_file|multiedit|str_replace_editor|apply_patch|lsp_rename|ast_grep_replace)$/;
const opaque =
  /^(?:pwsh|bash|shell|exec_command|interactive_bash|monitor_start|run_code|(?:user_)?terminal(?:_\w+)?)$/;
// Guard two known online render paths. DSH still owns sandbox networking.
// Reading a script or checking that it exists must not trigger this check.
export function externalRender(command: string) {
  return (
    /(?:^|[;&|\n]\s*)\s*(?:&\s*)?(?:["']?[^\r\n;|]*[\\/])?(?:python(?:3(?:\.\d+)?)?|py)(?:\.exe)?["']?\s+(?:-[\w.]+\s+)*["']?[^;\r\n|]*?md-to-docx[\\/]convert\.py(?:[ "'\r\n]|$)/im.test(
      command,
    ) ||
    (/mermaid\.ink\/(?:img|svg|pdf)\//i.test(command) &&
      /\b(?:curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|fetch|requests|urlopen|urllib|https\.get)\b/i.test(
        command,
      ))
  );
}
function clean(list: string[] = []) {
  if (
    list.length > 64 ||
    list.some((x) => !x.trim() || x.length > 1024 || /[\r\n\0]/.test(x))
  )
    throw Error("Invalid assignment scope.");
  return [...new Set(list.map((x) => x.trim()))];
}
function covers(fs: Fs, a: Target, b: Target) {
  return a.targetKey === b.targetKey || fs.contains(a, b);
}
export function collision(fs: Fs, a: Claim, b: Claim) {
  if (a.root !== b.root || a.owner === b.owner) return false;
  if (a.resources.some((x) => b.resources.includes(x))) return true;
  if (a.opaque || b.opaque)
    return !!(a.opaque || a.files.length) && !!(b.opaque || b.files.length);
  return a.files.some((f) =>
    b.files.some((g) => covers(fs, f, g) || covers(fs, g, f)),
  );
}

async function targets(
  fs: Fs,
  cwd: string,
  names: string[],
  signal: AbortSignal,
  relative: boolean,
) {
  if (!fs || !cwd) throw Error("DSH 文件服务不可用，暂时无法协调并行写入。");
  const options = { cwd, signal };
  const dir = relative ? await fs.resolve(".", options) : undefined;
  const resolved = await Promise.all(
    names.map(async (path) => {
      if (
        relative &&
        (isAbsolute(path) ||
          /^(?:[a-z]:|~|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)|[*?]/i.test(path))
      )
        throw Error(
          "write_scopes 只接受工作区内的相对文件或目录，不能使用通配符。",
        );
      const file = await fs.resolve(path, options);
      if (dir && !covers(fs, dir, file))
        throw Error("write_scopes 超出工作区。");
      return file;
    }),
  );
  signal.throwIfAborted();
  return resolved;
}

// Reservations coordinate work, never grant access. DSH still approves tools
// and owns path resolution, stale version checks, concurrency and cancellation.
export class Assignments {
  private active = new Map<string, Assignment>();
  private calls = new Set<Claim>();
  private requests = new Map<string, Delivery>();
  private previous = new Map<string, Worker>();
  private completed = new WeakMap<
    Delivery,
    Map<string, { id: string; version: number }>
  >();
  automatic(id: string) {
    const a = this.active.get(id);
    return a?.category === "writing" && !!a.request?.automaticWriter;
  }
  begin(id: string, text: string, scopeKey = "") {
    const request = new Delivery(text, this.requests.get(id), scopeKey);
    this.requests.get(id)?.close();
    this.requests.set(id, request);
    return request;
  }
  clear(id: string) {
    this.requests.get(id)?.close();
    this.requests.delete(id);
    this.previous.delete(id);
  }
  current(id: string) {
    return this.requests.get(id) ?? this.active.get(id)?.request;
  }
  owned(id: string) {
    return this.requests.get(id);
  }
  inspecting(id: string) {
    return (
      !!this.current(id)?.limits.inspection ||
      !!this.active.get(id)?.request?.limits.inspection
    );
  }
  localFilesOnly(id: string) {
    const active = this.active.get(id);
    const request = active?.request ?? this.current(id);
    return !!(
      request?.limits.documents &&
      request.limits.inspection &&
      (active?.offline || request.intent.offlineOnly)
    );
  }
  close() {
    for (const request of this.requests.values()) request.close();
    this.requests.clear();
  }
  last(id: string) {
    return this.previous.get(id);
  }
  private root(id: string) {
    return this.active.get(id)?.root ?? id;
  }
  private *others(root: string, id: string) {
    for (const group of [this.active.values(), this.calls.values()])
      for (const record of group)
        if (record.root === root && record.owner !== id) yield record;
  }
  private conflicts(fs: Fs, candidate: Claim) {
    for (const other of this.others(candidate.root, candidate.owner)) {
      if (collision(fs, candidate, other))
        throw Error(
          "OMO 写入范围或独占资源与正在执行的任务冲突。请等待完成，或改派不重叠的范围。",
        );
    }
  }
  private async resolve(
    fs: Fs,
    cwd: string,
    signal: AbortSignal,
    scope: Scope,
  ) {
    const names = clean(scope.write_scopes);
    return {
      files: names.length ? await targets(fs, cwd, names, signal, true) : [],
      resources: clean(scope.resources).map((s) => s.toLowerCase()),
    };
  }
  async preflight(
    fs: Fs,
    cwd: string,
    parent: string,
    signal: AbortSignal,
    items: (Scope & {
      prompt: string;
      inputs?: InputRef[];
      after?: number[];
    })[],
  ) {
    const pending: Claim[] = [];
    const seen = new Set<string>();
    for (const task of items) {
      const key = assignmentKey(task);
      if (seen.has(key))
        throw Error(
          "ULW 任务重复或为空。整批尚未派发。顶层是第 1 项，parallel 从第 2 项开始。请按独立证据范围修正后一次提交。",
        );
      seen.add(key);
      const entry = {
        owner: "pending:" + pending.length,
        root: this.root(parent),
        ...(await this.resolve(fs, cwd, signal, task)),
      };
      this.conflicts(fs, entry);
      if (pending.some((other) => collision(fs, entry, other)))
        throw Error(
          "并行任务写入范围或独占资源重叠，整批尚未启动。顶层已是第一个任务。请将相同文件的修改合并给唯一负责人，保留其他独立任务。需要核对时可另派只读检查，独占资源分阶段使用。",
        );
      pending.push(entry);
    }
  }
  async reserve(
    fs: Fs,
    cwd: string,
    parent: string,
    worker: Worker,
    prompt: string,
    scope: Scope,
    signal: AbortSignal,
    readOnly: boolean,
    {
      recovery = false,
      deduplicate = true,
      skills = [],
      selection,
    }: {
      recovery?: boolean;
      deduplicate?: boolean;
      skills?: string[];
      selection?: Selection;
    } = {},
  ) {
    const request = this.current(parent);
    const resolved = await this.resolve(fs, cwd, signal, scope);
    signal.throwIfAborted();
    const key = prompt.trim().replace(/\s+/g, " ");
    const fingerprint =
      request && !recovery && deduplicate
        ? createHash("sha256")
            .update(
              JSON.stringify([
                parent,
                worker.role,
                worker.category,
                cwd,
                scope,
                skills,
                prompt.trim(),
              ]),
            )
            .digest("hex")
        : undefined;
    if (request && fingerprint) {
      const prior = this.completed.get(request)?.get(fingerprint);
      if (prior && prior.id !== worker.id && prior.version === request.version)
        throw Error(
          "相同范围的任务已完成，复用现有结果或按缺口续接 session_id=" +
            prior.id,
        );
    }
    if (this.inspecting(parent) && resolved.files.length)
      throw Error("本轮用户要求只读，禁止分派写入范围。");
    if (readOnly && resolved.files.length)
      throw Error("只读子代理不能声明写入范围。");
    const root = this.root(parent);
    for (const other of this.active.values()) {
      if (other.id === worker.id) throw Error("该子会话仍在运行。");
      if (
        !recovery &&
        other.parent === parent &&
        other.key === key &&
        !other.recovery
      )
        throw Error("同一任务已在执行，请等待已启动的子会话。");
      if (
        other.root === root &&
        worker.category === "writing" &&
        other.category === "writing" &&
        (!resolved.files.length || !other.files.length)
      )
        throw Error("已有 Writing 在执行。不同文档需分别指定 write_scopes。");
    }
    const item: Assignment = {
      owner: worker.id,
      root,
      parent,
      ...worker,
      request,
      recovery,
      fingerprint,
      selection,
      key,
      ...resolved,
      offline:
        !!request?.intent.offlineOnly || !!this.active.get(parent)?.offline,
      declared: scope.write_scopes !== undefined,
      readOnly:
        readOnly || scope.write_scopes?.length === 0 || this.inspecting(parent),
      started: false,
    };
    this.conflicts(fs, item);
    this.active.set(item.id, item);
    return item;
  }
  start(event: Pick<RunEvent, "id" | "parentSessionId" | "runId">) {
    const a = this.active.get(event.id);
    if (!a || a.started || a.parent !== event.parentSessionId) return false;
    a.started = true;
    a.runId = event.runId;
    if (a.request && this.owned(a.parent) === a.request)
      a.request.handoffs.start(a.id, a.selection);
    a.request?.start(a.id, a.role, a.category, a.recovery);
    return true;
  }
  abortReservation(a: Assignment) {
    if (this.active.get(a.id) === a && !a.started) this.active.delete(a.id);
  }
  end(e: RunEvent) {
    const a = this.active.get(e.id);
    if (!a?.started || a.parent !== e.parentSessionId || a.runId !== e.runId)
      return;
    this.active.delete(e.id);
    const worker = { id: a.id, role: a.role, category: a.category };
    a.request?.end(worker, e.stopReason, e.lastAssistantMessage);
    if (
      a.request &&
      a.fingerprint &&
      a.request.results.at(-1)?.quality === "delivered"
    ) {
      const known = this.completed.get(a.request) ?? new Map();
      known.set(a.fingerprint, { id: a.id, version: a.request.version });
      this.completed.set(a.request, known);
    }
    if (
      a.request &&
      this.requests.get(a.parent) === a.request &&
      e.stopReason === "completed" &&
      !a.readOnly &&
      a.request.results.at(-1)?.valid
    )
      this.previous.set(a.parent, worker);
  }
  restriction(
    id: string,
    name: string,
    args: Record<string, unknown>,
    confinedShell = false,
  ) {
    const active = this.active.get(id);
    const request = this.current(id);
    const i = request?.intent;
    if (
      this.localFilesOnly(id) &&
      /^(?:web_fetch|webfetch|web_search|session_read|session_search|session_list)$/.test(
        name,
      )
    )
      return "仅允许读取本工作区的离线文档。请使用已授权的原生 Office 文档工具，无法提取时请报告缺口。";
    if (active?.selection && active.request?.lifetime.signal.aborted)
      return "本次成果交接的请求已结束，请停止使用先前的材料。";
    if (active?.request?.handoffs.stale(id))
      return "上游成果已更新。请停止使用旧版资料，向主代理报告需要重新核对的范围。";
    if (
      active &&
      (active.selection?.sources.length || request?.handoffs.received(id)) &&
      (networkAccess(name, args) ||
        name === "subagent" ||
        name === "team_create" ||
        (name === "send_message" &&
          !["lead", active.parent].includes(String(args.agent))))
    )
      return "已接收定向成果。请仅本地使用或向直属主代理报告，需要公开检索时由主代理单独派发。";
    // A correction can consume existing context only, for this activation.
    if (active?.recovery)
      return "仅补交已有成果。请直接返回已核实的结论与出处，缺少证据时说明限制，不要调用工具。";
    if (
      request &&
      !request.allowExternalRender &&
      ((opaque.test(name) &&
        externalRender(String(args.command ?? args.code ?? ""))) ||
        (/^web_?fetch$/.test(name) &&
          /^https?:\/\/mermaid\.ink\/(img|svg|pdf)\//i.test(
            String(args.url ?? ""),
          )))
    )
      return "该转换可能将图表源码发送至外部服务。请使用本地渲染或保留源码，获得明确授权后再使用在线渲染。";
    // DSH confines filesystem writes, not arbitrary network use by a script.
    if (
      (i?.offlineOnly || active?.offline) &&
      (confinedShell || networkAccess(name, args))
    )
      return "当前任务仅允许离线处理。";
    if (i?.solo && (name === "subagent" || name === "team_create"))
      return "用户要求本次由主代理独立完成。";
    if (
      this.automatic(id) &&
      (opaque.test(name) ||
        (changes.test(name) && name !== "write") ||
        name === "send_message")
    )
      return "自动整理只允许使用文件工具新建目标文档。遇到现有文件时请保留原文件并向主代理报告。";
    if (
      active &&
      opaque.test(name) &&
      !confinedShell &&
      active.files.length &&
      Array.from(this.others(active.root, id)).some(
        (other) => other.files.length,
      )
    )
      return "多个写入负责人正在并行工作。命令无法限定写入范围。请用文件工具改动并回读本人文件，结束后由主代理统一验收，勿重试命令。";
    if (
      (active?.readOnly || this.inspecting(id)) &&
      (changes.test(name) || (opaque.test(name) && !confinedShell))
    )
      return "本次任务只读。请使用已授权的读取或文档工具。若验收命令被拒，报告给主代理，在并行写入结束后统一执行，勿重试。";
  }
  // A child keeps its claimed targets until the host confirms subagent/end.
  // Short parent tool calls reserve only their execution window.
  async enter(fs: Fs, cwd: string, id: string, exec: Call) {
    if (
      this.inspecting(id) &&
      (changes.test(exec.name) || opaque.test(exec.name))
    )
      throw Error("本轮请求只读，禁止写入或未隔离的命令。");
    const shell = opaque.test(exec.name);
    if (!shell && !changes.test(exec.name)) return;
    if (!this.active.size) return;
    const a = this.active.get(id);
    const root = this.root(id);
    const names = paths(exec);
    const unknown = shell || exec.host || !names?.length;
    const files = unknown
      ? []
      : await targets(fs, cwd, names, exec.signal, false);
    if (this.automatic(id)) {
      if (
        exec.name !== "write" ||
        files.length !== 1 ||
        !/\.(?:md|markdown)$/i.test(files[0].displayPath) ||
        !fs.stat
      )
        throw Error("自动整理只能新建明确的 Markdown 文档。");
      if (await fs.stat(files[0], exec.signal))
        throw Error("目标文档已经存在，已保留原内容。请核对后再定点修改。");
    }
    if (
      a?.declared &&
      !unknown &&
      files.some((f) => !a.files.some((allowed) => covers(fs, allowed, f)))
    )
      throw Error("修改目标超出已分配的 write_scopes，请由原负责人处理。");
    if (unknown && a?.declared && !shell)
      throw Error("无法核对写入范围，请改用可定位的文件工具。");
    const claim = { owner: id, root, files, resources: [], opaque: !!unknown };
    this.conflicts(fs, claim);
    if (a && !a.declared)
      for (const f of files)
        if (!a.files.some((g) => g.targetKey === f.targetKey)) a.files.push(f);
    this.calls.add(claim);
    return () => {
      this.calls.delete(claim);
    };
  }
}
