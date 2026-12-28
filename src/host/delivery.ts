// Short, turn-local decisions. Only the actual user message creates a request.
// Native delivery (including background children) remains authoritative.
import {
  quality,
  canRecover,
  ReportBuffer,
  ChildTransport,
  formalText,
  type Quality,
} from "./child-result.ts";
import { ReceiptEchoes } from "./reuse.ts";
import { Collaboration } from "./collaboration.ts";
import { Handoffs } from "./handoffs.ts";
import { RequestLimits } from "./request-limits.ts";
import { Efficiency } from "./efficiency.ts";
import { Verification } from "./verification.ts";
import { Diagnostics } from "./diagnostics.ts";
import { Evidence } from "./evidence.ts";
import { FileDelivery, desktopRequested } from "./file-delivery.ts";
import { offline, publicQuery, trendGuide, trendQuery } from "./ulw.ts";
import type { WorkspaceFS } from "./files.ts";

const document =
  /(?:\b(?:markdown|md|readme|report|manual|guide)\b|\.md\b|报告|总结稿|技术文档|设计文档|Word文档|说明书|手册|白皮书|调研稿|汇总表)/i;
const produce =
  /生成|整理|输出|形成|编写|撰写|写[成份入出个到]|合并|总结[为成]|汇总|保存|放到|落盘|导出|\b(?:write|generate|draft|create|produce|compile|merge|save|consolidate)\b/i;
const collate =
  /汇总|合并|整[理合]|归纳|总结|去重|\b(?:summari[sz]e|merge|consolidate|combine|synthesi[sz]e)\b/i;
const collection =
  /目录|文件夹|多个|[两三四五六七八九十\d]+[份个篇]|各份|这些|全部|所有|批量|\.md\b.*\.md\b|\b(?:folder|directory|files|documents|drafts|reports)\b/i;
const local =
  /本地|当前的?(?:目录|项目|仓库)|代码库|源码|文件夹|项目[中里]|[a-z]:[\\/]|package\.json|\b(?:repo|repository|local|workspace|codebase)\b/i;
const skipLocalRead =
  /(?:无需|不必|不用|不需要|不要|禁止|不得|不能|无需再)\s*(?:查看|检查|读取|检索|扫描|浏览|搜索|访问|看|查|使用)?(?:任何|当前|本地|项目|工作区|文件夹|源码|代码库)|\b(?:without|do not|no need to) (?:reading|read|inspect|scan|access|search)(?: the)? (?:local|workspace|repository|repo)\b/i;
const discovery =
  /筛选|挑选|抽取|匹配|选出|找出|相关(?:的)?(?:资料|内容|文件|文档)|检索[出到]|海量|上百|大量|\b(?:filter|select|relevant|hundreds)\b/i;
const external =
  /联网|上网|网络检索|网上|各大网站|全网|互联网|在线(?:检索|查)|官方(?:资料|要求|文档|规范|网站|元数据|登记)|线上公开|公开资料|https?:\/\/|\b(?:web|online|official|registry)\b/i;
const implementation =
  /(?:修复|重构|实现|开发|修改|新增|增加|编写).{0,16}(?:代码|接口|模块|功能|前端|后端|测试|组件|插件|服务端|客户端|程序|页面|系统)|(?:修复|排查).{0,14}(?:bug|故障|错误)|前后端|前端.{0,20}后端|\b(?:implement|refactor|debug|fix|build a feature)\b/i;
const skip =
  /(?:不要|禁止|无需|别|不需要|不用|只需|仅需|只|仅)[^。？！\n]{0,10}(?:建议|写入|写文件|生成|创建|保存|分析|解释|回答|方案|提议|步骤|计划|预览)|只读|如何|怎么|是否|为什么|能不能|假设|改个?错别字|改动一处|仅改|只改|\b(?:read[- ]only|do not (?:write|create)|no files?|how (?:to|do)|explain only|plan only|what if)\b|[?？]\s*$/i;
const noDelegate =
  /(?:不(?:要|用|得|允许|需要|能)?|禁用|禁止|拒绝|勿|别|无需)\s*(?:再|自动|调用|使用|启动|创建|开启|派发|派|唤醒|委派|派给|分配|给|任何|其他|新|的|\s)*(?:子(?:智能体|代理|agent)|委派|分派|派工)|(?:仅|只)(?:由|用)?主(?:模型|代理|智能体)|\b(?:no sub[- ]?agents?|(?:do not|don't|never|without) (?:delegate|delegating|using subagents?))\b/i;
// A single prohibition can govern a list, e.g. “禁用工具、委派及文件操作”.
const noDelegationInList =
  /(?:禁用|禁止|不要|不得|无需|勿)(?:\s*(?:(?:使用|调用)?工具|读写文件|写文件|文件操作|联网|搜索)\s*(?:、|以及|及|和|或))+\s*(?:(?:使用|调用|启动)?子(?:智能体|代理|agent)|委派|分派|派工)(?=$|[\s。、，；！？]|以及|及|和|或)/i;
const networkTool =
  /^(?:web(?:_?(?:fetch|search))|mcp__(?:exa(?:[-_]?(?:ai|mcp))?|websearch|context7|grep[-_]app|tavily|playwright|browser)__.+)$/i;
export function networkAccess(name: string, args: Record<string, unknown>) {
  const command = String(args.command ?? "");
  // Matching a literal link in a local report is not a fetch. Exempt only
  // the literal PowerShell pattern, never URLs in executable expressions.
  const targets =
    name === "pwsh"
      ? command.replace(
          /-(?:not)?match\s+(?:\[regex\]::Escape\(\s*)?'https?:\/\/[^'\r\n]*'/gi,
          "",
        )
      : command;
  return (
    networkTool.test(name) ||
    (/^(?:pwsh|bash|shell|exec_command|interactive_bash)$/.test(name) &&
      (/\b(?:curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|git\s+(?:fetch|clone|pull|push)|npm\s+(?:install|view)|requests\.(?:get|post)|urlopen)\b/i.test(
        command,
      ) ||
        /https?:\/\//i.test(targets))) ||
    (["omo_mcp", "skill_mcp"].includes(name) &&
      /^(?:websearch|exa|tavily|context7|grep[-_]app|playwright|browser)$/i.test(
        String(args.server ?? args.mcp_name ?? args.server_name),
      ))
  );
}

// Only pre-dispatch short, unambiguous requests for a *new* Markdown file.
// In particular the presence of a .md input says nothing about the output.
function localMarkdown(task: string) {
  if (
    !/(?:目录|文件夹|[两三四五六七八九十\d]+[份个篇]|folder|directory|\.md\b.*\.md\b)/i.test(
      task,
    )
  )
    return false;
  if (
    !/(?:保存|放[到在入]|写入|生成|另存|输出[到为]|save|write|into|to\s+\S+\.md)/i.test(
      task,
    )
  )
    return false;
  if (
    !/(?:\.(?:md|markdown)(?![a-z0-9.])|markdown|(?:版|为|成|\s)md(?:文件|放|文档|\s|$))/i.test(
      task,
    )
  )
    return false;
  if (
    /["'“”「」‘’\x60?？]|^\s*[>#]|@\w+|\b(?:pdf|docx?|xlsx?|pptx?|html|csv|json|txt|word|excel)\b/im.test(
      task,
    )
  )
    return false;
  if (
    /如果|例如|比如|示例|示范|假如|能否|请问|建议|待确认|确认[前后]|等待|等我|先问|先.{0,10}(?:看|确认|解释|讨论|分析|审|预览)|审[核批]|暂[不缓]|未(?:经|获)|只看|提示词|解释|对话|会话|以外|覆盖|删除|代码|脚本|修改已有|替换已有/.test(
      task,
    )
  )
    return false;
  if (
    /(?:勿|别|不必|不需要|不得|无需|不要|禁止|不能|不允许|不想|不希望|不用|不可以|不准|不应|不)[^。，；\n]{0,7}(?:改|动|创建|合并|写|保存|生成|执行|变更|输出|落盘|处理|操作)/.test(
      task,
    )
  )
    return false;
  return !/\b(?:if|unless|example|question|discuss|plan|only explain|quote|no changes|approve|before|prompt|code|delete|overwrite|avoid|never|do not (?!access|use the web))\b/i.test(
    task,
  );
}

export function deliveryIntent(text: string) {
  const task = text.replace(/\x60\x60\x60[^]*?\x60\x60\x60/g, " ").trim();
  const offlineOnly = offline(task);
  const solo = noDelegate.test(task) || noDelegationInList.test(task);
  const explicit = /^\s*[@/]/.test(task);
  const quiet =
    explicit ||
    solo ||
    skip.test(task.replace(/(?:不要|禁止|不用|无需)联网[，,。；\s]*/g, ""));
  // Keep direct dispatch conservative. A question about the subject of a
  // report and a question about *creating* a report have different effects.
  const clauses = task.split(/[，,。；;\n]/);
  const affirmative = clauses.some(
    (part) =>
      !skip.test(part) &&
      /(?:生成|撰写|整理成|编写|汇总为|保存为|输出为|导出|写成)/.test(part) &&
      document.test(part),
  );
  const requestedReport =
    affirmative &&
    !/["“”「」]|提示词|举例|示例|假设|如果|如何|怎么|能否|是否|只读|[?？]|先.{0,9}(?:确认|审阅)|(?:不要|不得|不用|禁止|无需|不必|别|暂不|仅|只需|只要)(?!联网|上网|委派|调用)/i.test(
      task,
    );
  const web = !offlineOnly && (external.test(task) || publicQuery(task));
  const code = !quiet && implementation.test(task);
  const report =
    (!quiet || (!explicit && !solo && requestedReport)) &&
    document.test(task) &&
    produce.test(task) &&
    !/(?:简短|简要|一句话|一两句|几句话|brief|short)\s*(?:的|版|technical)?\s*(?:核对|检查|验证)?(?:报告|总结|说明|report|summary)/i.test(
      task,
    );
  const selection = discovery.test(task);
  const bundle =
    report &&
    !code &&
    !web &&
    !selection &&
    collate.test(task) &&
    collection.test(task);
  // A prohibition about reading the repo is not a second source. Consider
  // positive local instructions separately from any public-query limits.
  const mixed =
    web &&
    task
      .split(/[。！？；，,;\n]/)
      .some((clause) => local.test(clause) && !skipLocalRead.test(clause));
  const complex =
    code &&
    /跨模块|重构|前后端|接口契约|并行|集成|前端.*后端|多个模块|\b(?:refactor|parallel|integration|full.stack)\b/i.test(
      task,
    );
  const followUp =
    !quiet &&
    /(?:继续|刚才|上述|上次|之前|原来|基于|接着|上一版|那份|补充|追加|修订|重写|continue|revise|amend)/i.test(
      task,
    );
  // Reserve automatic execution for an explicit local collection and a
  // requested file. Questions, quoted instructions and edits stay model-led.
  const direct =
    !quiet &&
    bundle &&
    !followUp &&
    text.trim() === task &&
    task.length <= 900 &&
    localMarkdown(task);
  return {
    direct,
    complex,
    offlineOnly,
    solo,
    explicit,
    code,
    report,
    selection,
    bundle,
    mixed,
    web,
    followUp,
    desktop: !explicit && (!quiet || requestedReport) && desktopRequested(task),
    trends: web && trendQuery.test(task),
  };
}

export type Intent = ReturnType<typeof deliveryIntent>;
export type Channels = {
  writing: boolean;
  explore: boolean;
  librarian: boolean;
};
export type Worker = { id: string; role: string; category?: string };
type Outcome = Worker & { valid: boolean; quality: Quality };
// An explicit short limit alone is insufficient: a 200-word answer may
// require reading a whole manual. Inspect only metadata in the named cwd.
export async function tinyCollection(
  task: string,
  fs: WorkspaceFS,
  cwd: string,
  signal: AbortSignal,
) {
  const limit = task.match(
    /(?:限|不超过|至多|最多|within|at most)\s*(\d+)\s*(?:字|words?)/i,
  );
  if (
    !limit ||
    +limit[1] > 500 ||
    !/(?:当前目录|本目录|current (?:directory|folder))/i.test(task) ||
    !/markdown|\.md\b/i.test(task) ||
    /[\\/]|递归|子目录|子文件夹|嵌套|recursive/i.test(task) ||
    !cwd ||
    !fs
  )
    return false;
  try {
    const dir = await fs.resolve(".", { cwd, signal });
    const entries = (await fs.listDir(dir, signal)).filter((f) =>
      /\.(?:markdown|md)$/i.test(f.name),
    );
    if (entries.length < 2 || entries.length > 6) return false;
    let total = 0;
    for (const entry of entries) {
      if (entry.type !== "file" || !fs.contains(dir, entry.target))
        return false;
      const size = entry.size ?? (await fs.stat(entry.target, signal))?.size;
      if (size === undefined || size < 0 || !Number.isFinite(size))
        return false;
      total += size;
    }
    return total > 0 && total <= 4096;
  } catch {
    signal.throwIfAborted();
    return false;
  }
}

export function markdownIssues(body: string) {
  const issues: string[] = [];
  if (!body.trim()) issues.push("empty file");
  if (body.includes("\uFFFD")) issues.push("replacement characters");
  let fence = "";
  for (const line of body.split(/\r?\n/)) {
    const match = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (!match) continue;
    if (!fence) fence = match[1];
    else if (match[1].startsWith(fence) && !match[2].trim()) fence = "";
  }
  if (fence) issues.push("unclosed code fence");
  return issues;
}
export const authorTask =
  'Use subagent(category="writing", run_in_background=false) once for the complete deliverable. Select relevant handoff refs using inputs so exact sources, exceptions and dates reach the author. Give scope, target, authorized file locations and checks. The author reads, merges, writes, verifies and returns a short receipt.';
const sources =
  "Return supported findings, source locations, applicable version and gaps. Reuse evidence; restrict public queries to necessary public terms.";
const repairs =
  "Verify the actual result. For gaps continue the same direct child via session_id, never restart the whole job.";
export const codeTask =
  "Agree on observable behavior and shared interfaces first. Parallelize disjoint changes only; declare write_scopes and shared resources. One owner per shared file, lockfile, generator or test environment. Reproduce failures, check the actual diff and run applicable tests on the final revision. Report failing, skipped and untested items separately.";

export function initialAdvice(i: Intent, c: Channels, prior?: Worker) {
  if (i.solo || i.explicit) return "";
  if (i.followUp && prior)
    return (
      "For a change to the same deliverable prefer the previous owner, session_id=" +
      prior.id +
      ". Check current revisions and resume only the changed scope. Never overwrite user edits."
    );
  if (i.bundle && c.writing)
    return (
      "First action before reading source bodies: " +
      authorTask +
      " Let this single author handle the input set end-to-end. A file list is enough for you. Do not include the target among its own inputs. " +
      repairs
    );
  const parts = [];
  if (i.mixed && c.explore && c.librarian)
    parts.push(
      "For local and public evidence, use Explore and Librarian concurrently for independent questions. For version-dependent research delegate local version discovery to Explore first, then ask Librarian for the exact official record using only public identifiers. " +
        sources,
    );
  if (i.selection && i.report && c.explore)
    parts.push(
      "Have Explore narrow the corpus by names, headings and relevant sections. Partition by distinct scope, check omissions, return locations and limitations. Do not load the whole corpus into the parent.",
    );
  if (i.web && i.report && !i.mixed && c.librarian)
    parts.push(
      "Partition public evidence by independent questions among Librarians. Check provenance and version conflicts before writing. Use one owner per topic. Pass only selected facts, precise source locations, unresolved conflicts and acceptance checks downstream.",
    );
  if (i.trends) parts.push(trendGuide);
  if (i.complex) parts.push(codeTask);
  if (i.report && c.writing && !i.code)
    parts.push(
      "For this requested document collect only missing evidence, then " +
        authorTask,
    );
  return parts.join("\n");
}

export function usableResult(reason: string, blocks?: unknown) {
  const status = quality(reason, blocks);
  return status === "delivered" || status === "partial";
}

const changedTools = new Set([
  "write",
  "write_file",
  "edit",
  "edit_file",
  "multiedit",
  "apply_patch",
  "str_replace_editor",
]);
const checks =
  /(?:^|&&|[;\n])\s*(?:&\s*)?(?:(?:npm|pnpm|yarn|bun|npx|node|dotnet|go|cargo|mvn|gradle|python|deno)(?:\.exe)?\s+(?:[^|;\n]{0,80})?(?:test|spec|check|lint|build|typecheck|--noEmit)|(?:pytest|jest|vitest|tsc|ctest)(?:\.exe)?(?:\s|$))/i;
export function testCommand(name: string, command: unknown) {
  return (
    /^(?:pwsh|bash|shell|exec_command)$/.test(name) &&
    typeof command === "string" &&
    checks.test(command)
  );
}

// Never derive a child identity or instructions from tool result prose.
export class Delivery {
  readonly collaboration = new Collaboration();
  readonly limits: RequestLimits;
  readonly files: FileDelivery;
  readonly verification: Verification;
  private executionBlocked = new Set<string>();
  sandboxBlocked(id: string, cwd: string) {
    this.failedSandboxWorkspaces.add(cwd);
    this.executionBlocked.add(id);
    this.verification.block();
    this.metrics.blocked("执行环境不可用");
  }
  // Scoped to one original request and its active descendants only.
  readonly failedSandboxWorkspaces = new Set<string>();
  readonly lifetime = new AbortController();
  readonly handoffs = new Handoffs();
  close() {
    this.lifetime.abort();
    this.handoffs.clear();
    this.collaboration.reset();
  }
  summary() {
    return [
      this.metrics.summary(),
      this.collaboration.summary(),
      this.files.summary(),
      this.handoffs.summary(),
      this.limits.summary(),
    ]
      .filter(Boolean)
      .join("\n");
  }
  readonly intent: Intent;
  readonly metrics = new Efficiency();
  readonly transport = new ChildTransport();
  readonly diagnostics = new Diagnostics();
  readonly preserveOutput: boolean;
  readonly echoes = new ReceiptEchoes();
  readonly allowExternalRender: boolean;
  readonly running = new Set<string>();
  readonly results: Outcome[] = [];
  private recovered = new Set<string>();
  private sent = new Set<string>();
  private denied = new Set<string>();
  private reviewedWriter?: Outcome;
  private reviewedRevision = -1;
  private offered = false;
  private reviewOffered = false;
  private evidence = false;
  private inspected = new Set<string>();
  private revision = 0;
  private checked = -1;
  private failed = false;
  private observed = new Set<string>();
  private output = new Set<string>();
  private issues = new Map<string, string[]>();
  private facts = new Map<string, string>();
  private owners = new Map<string, string>();
  private checksFailed = new Set<string>();
  private dispatched = false;
  private specialists = new Set<string>();
  private receipts = new Set<string>();
  routing(permissions: Channels) {
    if (this.intent.solo || this.intent.explicit || this.running.size)
      return "";
    const notes: string[] = [];
    if (
      this.intent.mixed &&
      permissions.explore &&
      permissions.librarian &&
      !this.specialists.has("librarian") &&
      !this.intent.offlineOnly
    ) {
      if (this.receipts.has("explore"))
        notes.push(
          'Local evidence is ready. For missing public facts now use subagent_type="librarian" once, with only authorized public search terms. No private paths, files, identifiers or local inputs. Ask for the exact official URL, values and gaps.',
        );
    }
    if (this.receipts.size) {
      notes.push(
        "Results just delivered by " +
          Array.from(this.receipts).join(", ") +
          ". Reuse an exact supported result, including version and original URL. Check only missing, disputed, stale or high-risk facts. Keep deductions and unknowns separate. Repeating the same lookup is not independent evidence. For a gap use a different test or continue its owner. Preserve uncertainty in the deliverable.",
      );
      this.receipts.clear();
    }
    return notes.join("\n");
  }
  keepLocal() {
    this.offered = true;
    return "The Markdown inputs are small. Handle directly: glob once, read the requested sources in parallel, write once, verify with one read. Preserve existing files. No delegation, research, shell or further checks unless a specific discrepancy remains.";
  }
  get automaticWriter() {
    return this.dispatched;
  }
  get suppressReminders() {
    return this.intent.solo || (this.intent.report && this.offered);
  }
  claimDirect() {
    if (
      !this.intent.direct ||
      this.offered ||
      this.dispatched ||
      this.revision ||
      this.running.size ||
      this.results.length
    )
      return false;
    this.dispatched = true;
    this.offered = true;
    return true;
  }
  receipt() {
    if (!this.output.size)
      return "No successful file-tool write was observed. Verify the requested path and any partial work before reporting success.";
    const issues = Array.from(this.issues.values()).flat();
    return (
      "Native file operations observed: " +
      JSON.stringify(
        [...this.output].slice(-8).map((path) => ({
          path,
          owner: this.owners.get(path),
          readBack: this.inspected.has(path),
          observed: this.facts.get(path),
        })),
      ) +
      (this.inspected.size === this.output.size
        ? ". Author read back the saved output."
        : ". Verify the saved output if not otherwise checked.") +
      " Source files read: " +
      JSON.stringify(
        [...this.observed].filter((f) => !this.output.has(f)).slice(0, 8),
      ) +
      (issues.length ? ". Check flagged content: " + issues.join(", ") : "") +
      ". Use this receipt. Readback alone does not establish accuracy. Verify missing outputs, links, unsupported claims and affected sections only. Resume the original owner for a focused fix, then recheck changed items. If no gap remains, answer now without extra tools. Never reread all sources or reproduce the document."
    );
  }
  readonly evidenceLog: Evidence;
  readonly scopeKey: string;
  constructor(task: string, previous?: Delivery, scopeKey = "") {
    this.limits = new RequestLimits(task);
    this.verification = new Verification(task);
    this.scopeKey = scopeKey;
    this.evidenceLog = new Evidence(
      task,
      previous?.scopeKey === scopeKey ? previous.evidenceLog : undefined,
    );
    this.intent = deliveryIntent(task);
    this.files = new FileDelivery(
      this.intent.desktop && !this.limits.inspection,
    );
    if (
      this.evidenceLog.supplement &&
      previous?.scopeKey === scopeKey &&
      previous.intent.offlineOnly
    )
      this.intent.offlineOnly = true;
    this.preserveOutput =
      /原样输出|完整(?:输出|日志|原文)|逐字|不要(?:压缩|省略)|verbatim|full (?:output|logs?)/i.test(
        task,
      );
    // Require a separate, affirmative instruction. Quoted material or a
    // request to export Word alone does not authorize an external renderer.
    const instruction = task.replace(/\x60\x60\x60[^]*?\x60\x60\x60/g, "");
    this.allowExternalRender =
      !this.intent.offlineOnly &&
      !/(?:禁止|不要|不得|不允许|不可|不能|拒绝|don't|never|do not)/i.test(
        instruction,
      ) &&
      /^\s*(?:允许|同意|授权|请)(?:使用|通过)?\s*mermaid\.ink\s*(?:在线)?渲染(?:图表|流程图)?[。.!！]?\s*$/im.test(
        instruction,
      );
  }
  private reports = new Map<string, ReportBuffer>();
  private restored = new Map<string, { closing: string; answer: string }>();
  start(id: string, role = "", category?: string, recovery = false) {
    this.collaboration.begin(id);
    this.specialists.add(category ?? role);
    this.diagnostics.begin(
      id,
      !this.preserveOutput && !category && canRecover(role),
    );
    this.restored.delete(id);
    if (canRecover(role) && !category && !recovery)
      this.reports.set(id, new ReportBuffer());
    else this.reports.delete(id);
    this.running.add(id);
    this.echoes.reset(id);
    this.sent.delete(id);
    this.denied.delete(id);
    this.metrics.start(this.running.size, id, category ?? role, recovery);
  }
  record(id: string, e: Parameters<ReportBuffer["record"]>[0]) {
    this.reports.get(id)?.record(e);
  }
  resolve(id: string, reason: string, blocks: unknown): unknown {
    if (reason !== "completed" || this.sent.has(id) || this.denied.has(id))
      return blocks;
    const restored = this.restored.get(id);
    if (restored?.closing === formalText(blocks).trim()) return restored.answer;
    return this.reports.get(id)?.lookup(blocks) ?? blocks;
  }
  notification(id: string, content: { type: string; text?: string }[]) {
    const visible = this.echoes.settle(id, content);
    if (visible.length < 2) return visible;
    const closing = visible.at(-1);
    const restored = this.restored.get(id);
    if (
      !restored ||
      closing?.type !== "text" ||
      closing.text?.trim() !== restored.closing
    )
      return visible;
    return [...visible.slice(0, -1), { type: "text", text: restored.answer }];
  }
  deliveredMessage(id: string, body: unknown) {
    if (this.running.has(id) && usableResult("completed", body))
      this.sent.add(id);
  }
  hasMessage(id: string) {
    return this.sent.has(id);
  }
  deny(id: string) {
    if (this.running.has(id)) this.denied.add(id);
  }
  wasDenied(id: string) {
    return this.denied.has(id);
  }
  end(worker: Worker, reason: string, blocks: unknown) {
    if (!this.running.delete(worker.id)) return;
    const final = this.resolve(worker.id, reason, blocks);
    if (typeof final === "string" && final !== blocks) {
      this.restored.set(worker.id, {
        closing: formalText(blocks).trim(),
        answer: final,
      });
      this.metrics.restore(worker.id);
    }
    this.reports.delete(worker.id);
    let status = quality(reason, final);
    if (this.executionBlocked.has(worker.id)) {
      if (status === "missing") status = "blocked";
      else if (
        status === "delivered" &&
        /(?:未实跑|未执行|无法执行|未运行|blocked|not run|could not run|unable to execute)/i.test(
          formalText(final),
        )
      )
        status = "partial";
    }
    const publish = status === "delivered" && !this.denied.has(worker.id);
    this.collaboration.finish(worker.id, publish);
    if (publish) {
      this.receipts.add(worker.category ?? worker.role);
      this.handoffs.publish(worker.id, final);
    }
    if (status === "missing" && this.sent.has(worker.id)) status = "delivered";
    if (status === "missing" && this.denied.has(worker.id)) status = "blocked";
    const valid = status === "delivered" || status === "partial";
    this.results.push({ ...worker, valid, quality: status });
    this.evidenceLog.finish(worker.id, worker.category ?? worker.role, status);
    this.metrics.finish(
      worker.id,
      status,
      this.running.size,
      worker.category === "writing",
    );
    if (valid && worker.category !== "writing") this.evidence = true;
  }
  missing() {
    const latest = new Map(this.results.map((r) => [r.id, r]));
    return [...latest.values()]
      .filter(
        (r) =>
          r.quality === "missing" &&
          !r.category &&
          canRecover(r.role) &&
          !this.intent.solo &&
          !this.running.has(r.id) &&
          !this.recovered.has(r.id) &&
          !this.sent.has(r.id),
      )
      .map((r) => r.id);
  }
  claimRecovery(id: string) {
    if (!this.missing().includes(id)) return false;
    this.recovered.add(id);
    return true;
  }
  private get writer() {
    return this.results.findLast((r) => r.category === "writing");
  }
  observe(
    name: string,
    args: Record<string, unknown>,
    ok: boolean,
    checkRevision?: number,
    owner?: string,
    after?: unknown,
    readBody?: string,
  ) {
    this.metrics.tool(name, args, ok);
    if (/^(pwsh|bash|shell|exec_command|run_code|interactive_bash|compress)$/.test(name))
      this.collaboration.changed();
    if (ok && changedTools.has(name)) {
      this.collaboration.changed();
      this.revision++;
      this.checksFailed.clear();
      this.reviewOffered = false;
      this.failed = false;
      for (const f of fileTargets(name, args)) {
        this.metrics.invalidate(f);
        if (owner) this.owners.set(f, owner);
        this.inspected.delete(f);
        this.output.add(f);
        this.issues.delete(f);
        this.facts.delete(f);
        const body =
          typeof after === "string"
            ? after
            : name === "write"
              ? args.content
              : undefined;
        this.verification.changed(
          f,
          typeof body === "string" ? body : undefined,
        );
        this.files.change(f, typeof body === "string" ? body : undefined);
        this.metrics.saved();
        if (/\.m(?:d|arkdown)$/i.test(f) && typeof body === "string") {
          this.issues.set(f, [
            ...markdownIssues(body),
            ...(owner ? this.handoffs.audit(owner, body) : []),
          ]);
          this.facts.set(
            f,
            body.length +
              " chars, " +
              (body.match(/^#{1,6}\s+/gm)?.length ?? 0) +
              " headings, " +
              (body.match(/^\x60{3}mermaid\b/gim)?.length ?? 0) +
              " Mermaid blocks",
          );
        }
      }
    }
    if (ok && name === "read" && typeof args.file_path === "string") {
      const file = args.file_path;
      this.observed.add(file);
      this.verification.read(
        file,
        readBody ?? "",
        args.offset === undefined && args.limit === undefined,
      );
      if (
        this.output.has(file) &&
        args.offset === undefined &&
        args.limit === undefined
      )
        this.inspected.add(file);
      if (this.observed.size >= 2) this.evidence = true;
    }
    if (ok && networkAccess(name, args)) this.evidence = true;
    if (checkRevision !== undefined && checkRevision === this.revision) {
      this.checked = checkRevision;
      const command = String(args.command ?? "").trim();
      if (ok) this.checksFailed.delete(command);
      else this.checksFailed.add(command);
      this.failed = !!this.checksFailed.size;
      this.verification.checked(!this.failed);
    }
  }
  get version() {
    return this.revision;
  }
  // Verification is independent of the right to dispatch another worker.
  review(canWrite: boolean, owner?: string) {
    if (this.running.size) return "";
    const verify = this.verification.advice(owner);
    if (verify) this.reviewOffered = true;
    return [this.advice(canWrite, true), verify].filter(Boolean).join("\n");
  }
  advice(canWrite: boolean, stopping = false) {
    if (
      this.intent.explicit ||
      this.intent.solo ||
      this.running.size ||
      this.dispatched
    )
      return "";
    const changed = this.handoffs.changes();
    if (changed) return changed;
    const author = this.writer;
    if (
      this.intent.report &&
      author &&
      (this.reviewedWriter !== author ||
        (this.reviewedRevision !== this.revision &&
          this.inspected.size < this.output.size &&
          !stopping))
    ) {
      this.reviewedWriter = author;
      this.reviewedRevision = this.revision;
      this.offered = true;
      return author.valid
        ? this.receipt()
        : "Writing stopped without a usable receipt. Check existing files before recovery. Do not retry refusals or cancelled work. " +
            this.receipt();
    }
    if (
      this.intent.report &&
      !this.offered &&
      canWrite &&
      !this.revision &&
      !this.intent.code
    ) {
      if (this.evidence || stopping) {
        this.offered = true;
        return (
          "Reassess the remaining document now. If sufficient evidence exists and substantial writing remains, " +
          authorTask +
          " If material is already drafted, verify directly. Do not repeat research."
        );
      }
    }
    if (!stopping || this.reviewOffered || !this.revision) return "";
    if (this.intent.code && (this.checked !== this.revision || this.failed)) {
      this.reviewOffered = true;
      return "Changes lack a successful check on the final revision. Verify the affected behavior with permitted tests, or clearly report the failure or limitation. Do not claim a pass from a prior revision.";
    }
    if (
      this.intent.report &&
      this.inspected.size < this.output.size &&
      !author
    ) {
      this.reviewOffered = true;
      return "Check the saved document and key sources once, without re-reading entire inputs or regenerating it. If checks are unavailable, report the gap.";
    }
    return "";
  }
}
function fileTargets(name: string, args: Record<string, unknown>) {
  if (name === "apply_patch")
    return Array.from(
      String(args.input).matchAll(
        /^\*\*\* (?:Add File|Update File|Move to):[ \t]*(.+)$/gm,
      ),
      (m) => m[1].trim(),
    );
  return typeof args.file_path === "string" ? [args.file_path] : [];
}
