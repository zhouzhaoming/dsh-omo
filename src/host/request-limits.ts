// Transient, one user request. A formatting check counts only a literal
// answer draft, never checks of a file, a build or a user's input dataset.
const terminal = /^(?:pwsh|bash|shell|exec_command)$/;
const cap =
  /(?:限|不超过|控制在|最多|以内|上限|至多|不多于|少于|within|at most|limit(?:ed)? to|under)\s*\d{1,5}\s*(?:个?字(?:符)?|词|characters?\b|words?\b)|\d{1,5}\s*(?:个?字(?:符)?|词)\s*(?:以内|以下|左右|上限)/i;
const count =
  /\.length\b|\bMeasure-Object\b[^\r\n;]*-Character|\blen\s*\(|\bwc\s+-[cm]\b/i;
function draftProbe(cmd: string) {
  // Ignore the literal draft when distinguishing measurements from real work.
  const shape = cmd.replace(
    /@(['"])\r?\n[\s\S]*?\r?\n\1@|'(?:[^']|'')*'|"(?:[^"\x60]|\x60.)*"/g,
    "''",
  );
  if (cmd.length - shape.length <= 35 || !count.test(shape)) return false;
  // Treat any extra executable verb, including an unknown build/test runner,
  // as real work. Accept just assignments of literals and measurement syntax.
  const remainder = shape.replace(
    /\$\w+|\.(?:Length|Characters?)\b|-(?:c?replace|ireplace|Character)\b|\b(?:Measure-Object|Write-Output|echo|printf|print|len|wc)\b|-[cm]\b/gi,
    "",
  );
  return /^[\s'=();,+|\d]*$/.test(remainder);
}
export function inspectionOnly(task: string) {
  return /(?:^|[\s。！？、，,；;])(?:全程|仅限|保持|只允许)?只读(?:核对|分析|调查|检查|审查|排查|模式|操作|访问|查看|读取|处理|检索|离线)?(?=$|[\s，。！？、,；;])|(?:禁止|不要|不得|不允许|请勿)(?:任何|新建或|在本地)?(?:写入|写文件|修改|更改|新增|创建)(?:任何|本地|项目|工作区)?文件(?:$|[。；，、,\s])|\bread[- ]only (?:task|audit|investigation|workspace|mode)\b|\b(?:do not|never) (?:write|edit|modify) (?:any )?files\b/i.test(
    task,
  );
}
export function localOffice(task: string) {
  return /(?:\b(?:docx?|xlsx?|pptx?|office|word|excel|pdf)\b|文档|表格|工作表|电子表|扫描件)/i.test(
    task,
  );
}
export class RequestLimits {
  readonly inspection: boolean;
  readonly documents: boolean;
  private readonly brief: boolean;
  private probes = 0;
  private blocked = 0;
  private extracts = new Map<string, Set<string>>();
  private readonly originals = new Set<string>();
  // Native Office places its read-only txt/csv result in DSH storage.
  // Never grant a sibling, a new input or a directory the same exception.
  recordExtract(id: string, result: string) {
    const path = result.match(
      /^[^\r\n]*\): ([^\r\n]+\.(?:txt|csv))[ \t]*$/im,
    )?.[1];
    if (!path) return;
    const paths = this.extracts.get(id) ?? new Set<string>();
    paths.add(path);
    this.extracts.set(id, paths);
  }
  extracted(id: string, path: unknown) {
    return typeof path === "string" && !!this.extracts.get(id)?.has(path);
  }
  namedDocument(path: unknown) {
    return typeof path === "string" && this.originals.has(path);
  }
  constructor(text: string) {
    const task = text.replace(/\x60\x60\x60[^]*?\x60\x60\x60/g, " ");
    this.inspection = inspectionOnly(task);
    this.documents = localOffice(task);
    if (this.documents && this.inspection) {
      // An explicitly named file may live outside the project. Keep the
      // host's ordinary path permissions and never authorize its directory.
      for (const match of task.matchAll(
        /(?:[a-z]:[\\/]|(?<![a-z0-9:/.])\/)[^"\r\n<>|?*，；、。]*?\.(?:docx?|xlsx?|pptx?|odt|ods|pdf)(?![a-z0-9._\\/])/gi,
      ))
        this.originals.add(match[0]);
    }
    this.brief =
      cap.test(task) &&
      !/(?:字数统计工具|循环测量|统计.{0,8}(?:文件|日志)|(?:编写|生成|实现).{0,8}(?:脚本|测试程序)|\b(?:script|benchmark)\b)/i.test(
        task,
      );
  }
  get finish() {
    return this.probes >= 2;
  }
  get hint() {
    return this.probes
      ? this.finish
        ? "Draft length has been checked twice. Deliver the answer in this response. Shorten it directly, preserving facts and uncertainties. Do not invoke another tool or re-delegate for formatting."
        : "The draft has already been measured. Leave margin for the requested length. Answer directly once evidence is sufficient. Limit draft measurements to two."
      : "";
  }
  guard(name: string, args: Record<string, unknown>, denied = false) {
    if (
      !this.brief ||
      !terminal.test(name) ||
      !draftProbe(String(args.command ?? ""))
    )
      return;
    // A rejected read-only call never emits tools/execute. Count the attempt
    // once here, so a denial cannot turn into an endless formatting retry.
    if (denied && !this.finish) this.probes++;
    if (this.finish) {
      this.blocked++;
      return "已检查两次答复长度，请直接压缩并交付，保留必要证据和限制。";
    }
  }
  observe(name: string, args: Record<string, unknown>, ok: boolean) {
    if (!this.brief) return;
    if (terminal.test(name) && draftProbe(String(args.command ?? ""))) {
      if (ok) this.probes++;
    } else if (name !== "todo_write") this.probes = 0;
  }
  summary() {
    return this.probes || this.blocked
      ? "答复长度检查尝试 " +
          this.probes +
          " 次，拦截重复测量 " +
          this.blocked +
          " 次"
      : "";
  }
}
