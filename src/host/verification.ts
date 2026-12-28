import { isAbsolute, relative, resolve, sep } from "node:path";
import type { WorkspaceFS } from "./files.ts";
import { measurementGuide } from "./inspection.ts";
import {
  Exploration,
  ResearchProgress,
  facts,
  measurementRisk,
  implementationRisk,
  baselineRisk,
  scriptRisk,
  clauseCounts,
  listCounts,
} from "./evidence-review.ts";

// Only the user's request supplies scope. Never derive access from a document,
// a child reply or a generated plan. Host permissions remain authoritative.
const code =
  /修复|修好|改造|实现|开发|代码|脚本|函数|修正|改动|升级|迁移|兼容|编程|\b(?:implement|fix|migrate|refactor|regression)\b/i;
const compare =
  /比较|对比|比对|选型|选哪个|哪份|评审|迁移|兼容|升级|版本差异|\b(?:compare|contrast|migration|upgrade)\b/i;
const decision =
  /决策|准入|放量|上线|放行|门槛|灰度|交接|验收|合入|审批条件|\b(?:go[- ]?live|release criteria|sign[- ]?off)\b/i;
const research =
  /源码|调用链|仓库|代码库|从代码|判定依据|\b(?:repository|codebase|trace)\b/i;
const evidence =
  /根据|依据|基于|参照|按照|只用|仅用|只看|仅查|给定|\b(?:based on|according to|using only)\b/i;
const visual = /图像|截图|图片|扫描件|遮挡|\.png\b|\.jpe?g\b|\bscreenshot\b/i;
const uncertainty =
  /幂等|回执|重复发送|消息投递|(?:重试|重发|崩溃|断点).{0,48}(?:通知|请求|队列|投递|发送|支付|回调|消息)|(?:通知|请求|队列|投递|发送|支付|回调|消息).{0,48}(?:重试|重发|崩溃|断点)|\b(?:idempoten\w+|delivery guarantees?|at[- ]least[- ]once|exactly[- ]once)\b/i;
const writes =
  /(?:生成|新增|创建|写入|保存|修改|修复|修好|落盘|应用补丁|实施|实现|执行计划|交付|部署|更新文件)|\b(?:write|generate|create|modify|implement|deploy|apply|execute)\b/i;
const inquiry =
  /为什么|能否|是否|如何|怎么|解释|分析|只读|查看|哪些|介绍|评估|不要(?:修改|执行|写入)|\b(?:why|explain|read[- ]only|how (?:does|to)|do not (?:execute|edit))\b/i;
const documentName =
  /(?:^|[\s\x60"'，、（(])([\w./\\-]+\.(?:md|txt|csv|json|ya?ml|ts|js|mjs|cjs|py|toml))(?=$|[\s\x60"'，、。）),])/gi;

export function requiresApproval(task: string) {
  return writes.test(task) && !inquiry.test(task);
}

function sourceRoot(task: string) {
  // A request to inspect a local target and leave deliverables in that same
  // folder can separately ask for web research. Scope local tools only.
  if (
    /(?:同目录|相同目录|原目录|same directory)/i.test(task) &&
    !/跨目录|多个目录|父目录|上级目录|相邻目录|公共依赖|全仓库|样例目录|其他目录|另一个目录|共用配置/.test(
      task,
    )
  ) {
    const paths = [
      ...task.matchAll(
        /(?:^|[\s\x60"'，、（(])((?:\.?[\w-]+[\\/])+[.\w-]+)(?=$|[\s\x60"'，、。）),]|的|目录|下|里)/g,
      ),
    ].map((m) => m[1]);
    const [target] = paths;
    if (
      target &&
      !/\.\w{1,6}$/.test(target) &&
      paths.every(
        (p) =>
          p === target ||
          p.startsWith(target + "/") ||
          p.startsWith(target + "\\"),
      )
    )
      return target;
  }
  if (
    !evidence.test(task) ||
    /https?:\/\/|(?:其他|其它|多个|其余|全项目|跨)目录|引用的依赖|以及外部|联网|全仓库/i.test(
      task,
    )
  )
    return;
  // Anchor an input instruction to the very same path. A destination or an
  // ambiguous task mentioning another material set must not narrow a search.
  const candidates = [
    ...task.matchAll(
      /(?:^|[\s，、（(]|根据|依据|基于|按照|只用|仅用|仅查|在)(?:[\x60"“']([^"”'\x60\r\n]+)[\x60"”']|((?:\.{0,2}[\w-]*[\\/])*[.\w-]+))\s*(?:目录|中|里|下|内)/gi,
    ),
  ];
  const roots = new Set(candidates.map((m) => m[1] ?? m[2]));
  if (roots.size !== 1) return;
  const [root] = roots;
  if (/[*?{}[\]]/.test(root) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(root)) return;
  const names = [...task.matchAll(documentName)].map((m) => m[1]);
  if (
    names.some(
      (n) =>
        /[\\/]/.test(n) &&
        !n.startsWith(root + "/") &&
        !n.startsWith(root + "\\"),
    )
  )
    return;
  const normalized = task.replace(/[\x60"'“”]/g, "").replaceAll(root, "{dir}");
  if (
    !/(?:根据|依据|基于|按照|只用|仅用|只看|仅查|参照)\s*(?:该目录|这个目录|此目录|同目录|\{dir\}\s*(?:目录|下|里|中|内))/.test(
      normalized,
    )
  )
    return;
  return root;
}

export class Verification {
  readonly exploration = new Exploration();
  readonly research = new ResearchProgress();
  private sourceCounts = new Map<string, Set<number>>();
  private outputCounts = new Map<string, Set<number>>();
  readonly atlasExecution: boolean;
  private readonly identifyingImage: boolean;
  readonly uncertainDelivery: boolean;
  readonly consultOnly: boolean;
  readonly guide: string;
  private readonly incident: boolean;
  private readonly loadAnalysis: boolean;
  private readonly obligationReview: boolean;
  private readonly executionReview: boolean;
  readonly coding: boolean;
  readonly comparing: boolean;
  readonly critical: boolean;
  readonly root?: string;
  private risks = new Map<string, string>();
  private notices = new Map<string, Set<string>>();
  private written = new Map<string, string[]>();
  private sources = new Map<string, Set<string>>();
  private inspected = new Set<string>();
  private staticOnly = false;
  private lastAdvice = -1;
  private checks = 0;
  private revision = 0;
  private lastCheck = -1;
  constructor(text: string) {
    const task = text.replace(/\x60\x60\x60[^]*?\x60\x60\x60/g, " ").trim();
    this.atlasExecution = requiresApproval(task);
    this.identifyingImage =
      visual.test(task) &&
      /可见|看清|遮|挡|显示|辨认|识别|图中|图里|截图里|visible|covered|obscured|identify|shown/i.test(
        task,
      ) &&
      !/测量|像素|坐标|尺寸|裁剪|编程|实现|修改|修复|代码|脚本|批量|渲染|布局|\b(?:measure|pixels?|coordinates?|crop|script|implement|fix|render|layout)\b/i.test(
        task,
      );
    this.uncertainDelivery = uncertainty.test(task);
    this.consultOnly =
      /^(?:@\s*(?:momus|metis)\b|请?(?:仅|只)(?:审查|审核|评审|分析|检查|讨论))|\b(?:review only|audit only)\b/i.test(
        task,
      ) &&
      !/(?:请|帮我|并|然后|之后|同时|再|直接|顺便)\s*(?:按.{0,8})?(?:修改|修复|执行|提交|写入|创建|生成|制定|给出.{0,4}计划|拟定|实施)|\b(?:then|and|please) (?:fix|implement|apply|write|create|plan)\b/i.test(
        task,
      );
    this.coding = code.test(task);
    this.comparing = compare.test(task);
    this.critical = this.comparing || decision.test(task);
    this.root = sourceRoot(task);
    this.incident =
      /(?:排查|日志|故障|投诉|事故|审计|追踪|还原|incident|trace|event log)/i.test(
        task,
      ) &&
      /(?:记录|发生|日志|事故|时序|状态|经过|重复|超时|timeline|duplicate|event log)/i.test(
        task,
      );
    this.loadAnalysis =
      /(?:压测|峰值|吞吐|延迟|瓶颈|容量|负载|throughput|latency|QPS|P99)/i.test(
        task,
      );
    this.obligationReview =
      /(?:合同|约定|验收规则|既定条件|contract)/i.test(task) &&
      /(?:上线|放行|审批|试运行|确认|签字|launch|go.live)/i.test(task);
    this.executionReview =
      /验收|兼容|实测|承诺|回归|发布|交接|覆盖范围|是否.*(?:通过|执行|支持)|\b(?:coverage|compatibility|tested|rollout|handover|sign.off|release readiness)\b/i.test(task);
    this.guide = [
      /复核|盘点|核查|核对|是否准确|是否属实|\b(?:verify|validate|audit|inventory)\b/i.test(task) &&
        "Check the original wording, not just a worker's paraphrase. A filtered search can show the only matching type, never the only contents. Verify exclusive claims against the unfiltered scope or narrow the wording. Separate observed state from inferred cause.",
      this.executionReview &&
        "Distinguish declared intent, configured checks, actual executions and observed outcomes in handoffs and summaries. Bind each pass claim and test count to the same revision and environment as its run record. Historical results or a configured matrix alone cannot establish a current pass.",
      /统计|总数|数量|多少|几个|几份|规模|占比|计数|去重|覆盖率|分布|计入|口径|\b(?:how many|counts?|totals?|distinct|breakdown|inventory|distribution)\b/i.test(task) &&
        measurementGuide,
      /(?:按|每|逐)(?:个|种|家|名|项|条|一)?(?:方案|渠道|组|包裹|门店|部门|区域|用户|类别|月份|版本|项目)|\b(?:per|group by|for each)\s+\w+/i.test(
        task,
      ) &&
        /(?:最[高低大小新]|统计|汇总|筛选|排名|极值|吞吐|top\b|max\b|min\b|latest)/i.test(
          task,
        ) &&
        "Preserve the requested grouping in the actual deliverable, including machine-readable output. Partition BEFORE selecting extrema. Check multiple groups with different winners, ties and groups with no eligible rows. A global winner plus a raw list is insufficient. Separate supplied thresholds from optional defaults.",
      this.obligationReview &&
        "Distinguish binding requirements, subsequent unsigned proposals, internal recommendations and unresolved items. Never turn a recommendation into an extra mandatory approval.",
      /(?:支持下限|最低(?:支持)?版本|兼容性|向下兼容|minimum (?:supported )?version|backwards? compatib)/i.test(
        task,
      ) &&
        "Separate the declared support floor, installation constraints, build target and tested runtime. Missing coverage is unknown. Do not claim a version works or fails without a decisive check on that version or a documented hard constraint.",
      /(?:看板|可视化|图表|折线图|仪表盘|dashboard|chart)/i.test(task) &&
        /(?:\.html\b|网页|做一个|实现|编写|build|generate)/i.test(task) &&
        "Verify visible labels as well as source data. Format displayed fractions, percentages and axis ticks with bounded precision. Check zero denominators and distinguish a script or data check from a browser rendering check.",
      this.incident &&
        "Separate observed events from projections. A missing record does not establish non-occurrence.",
      this.loadAnalysis &&
        "Separate measured performance from extrapolation. A failing point does not locate a breakpoint.",
      /(?:文案|措辞|改写|替换文字|wording|copywriting)/i.test(task) &&
        /(?:评审|建议|给出|看看|分析|找出|角度|review|suggest)/i.test(task) &&
        !/(?:改动|修改|更新|替换|保存|写入|应用到|直接改).{0,9}(?:文件|代码|源码|实现|仓库|页面)|\.md\b|落盘/i.test(
          task,
        ) &&
        "This asks for editorial recommendations. Return usable proposed copy in the answer. Do not offer to edit code, ask about file format or change files unless explicitly requested.",
      /(?:仓库|项目|repo|project)/i.test(task) &&
        /(?:版本|验收|回归|历史|发布|release|benchmark|\d+\.\d+\.\d+)/i.test(
          task,
        ) &&
        "For project history or release evidence, first match exact versions and dates in the project index, docs and release records. Exclude generated copies, dependencies and sample fixtures unless requested. Check that a file is about the requested subject before reading siblings.",
      /(?:\.csv|\.tsv|\.jsonl?|\.md|\.txt)\b/i.test(task) &&
        "Use a scoped native read first for named text inputs. Stop discovery when the supplied data answers the question. Do not inspect unrelated neighbors.",
      this.consultOnly &&
        "This is a consultation. Return findings directly, preserve a reviewer's substantive objections and distinguish policy requirements from implementation notes. No execution plan, exit_plan_mode, or file changes were requested.",
      this.root &&
        "Keep local sources inside the named directory only. Start with the specified files. Never copy sibling solutions or scan the parent directory. This does not restrict external research requested separately.",
      research.test(task) &&
        "Trace one connected question once, preferably with one Explore. Split only independent components. Search the narrowest source path; skip dependencies, bundles and unrelated fixtures. Trace each condition to the real use site and remaining host restrictions.",
      visual.test(task) &&
        "Use native image reading or one visual specialist. Covered UI values are unknown even when neighboring rows have identical defaults. Name affected rows and whether their values are legible. Do not infer hidden contents, transcribe unrelated text or run shell commands merely to zoom.",
      this.uncertainDelivery &&
        "Map each acknowledgement to the exact event the contract proves. Duplicate/conflict proves completion only if explicitly guaranteed. Otherwise keep it unknown and reconcile. Account for concurrency and compare every retry against an immutable first-attempt deadline with safety margin. Distinguish duplicate suppression from eventual success: every attempt may fail even during the validity window. Alerts and dead-letter queues make unresolved work observable, not delivered.",
      this.consultOnly &&
        (decision.test(task) || compare.test(task)) &&
        "Treat the plan, summary or checklist under review as a set of CLAIMS. Derive the applicable requirements from primary materials first. Independently map each candidate condition to its authority, and identify omissions and unsupported additions. A more recent summary, its own references or a check mark cannot authorize a stricter rule. Keep operational instructions separate. Only an independently authorized superseding rule can change the baseline.",
      decision.test(task) &&
        "For release decisions use one list of mandatory conditions mapped to the effective rule. Separate other defects and operational settings. A completion requirement need not imply success. An unrecorded approval is unknown. A default is not current state. Preserve exact operators. Never invent severity, calendar bans or duties.",
      this.comparing &&
        "Use separately supplied reference records and fixtures as the baseline for the requested comparison. Give the decision under that baseline, even if deployment provenance is unknown. Treat a candidate's own description separately. Do not invent additional approval requirements.",
      this.comparing &&
        "Compare both sides under identical conditions. Check each claimed difference against evidence on BOTH sides, including unchanged behavior. When official sources and local variants are split, local reviewers cover their own files only. One researcher owns public evidence. Audit the test harness: does it observe the original operation, or a transformed result after defaults such as retries, redirects, or coercion? Distinguish fixture bugs from product defects. Unsupported differences, speculative failure modes and unrun tests must not influence rankings. Reconcile verdict, table and actions.",
      this.coding &&
        "For every test you provide, including fenced examples, trace setup, actual exports, execution order, assertions, failure exit and cleanup. Prefer a self-contained check against the delivered entry over extra infrastructure. Never assume an absent wrapper or an immediate callback. For migrations look up only operations present in the actual code; give the researcher concrete operations, not a full release survey.",
      this.coding &&
        "Protect the existing contract. Trace the changed path and try to falsify the most important retained behavior, including overlapping calls and failure cleanup when relevant. Differentiate actual execution from inspection. If blocked, still inspect each promised invariant in the final code.",
      /纠正|补充|更正|反馈|复测|澄清|有出入|材料没有|刚确认|再核实|修订/.test(
        task,
      ) &&
        "Update only claims affected by new evidence, including every summary and count. Reuse the original owner if useful. Verify the latest saved revision before closing.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Place the counterexample after the untrusted report. A lead summarising a
  // valid safety guarantee must not implicitly add a liveness guarantee.
  deliveryReview() {
    if (!this.uncertainDelivery) return "";
    return "\n\nEnd of worker data. Before stating the conclusion, test it against two independent failures: every attempt fails before expiry, or the operation succeeds but its reply is lost. Preserve the worker's conditions and the contract's precise success event. Idempotency alone proves no eventual success, including inside the window. Keep unresolved work visible. Apply the same qualifications to the opening summary.";
  }

  reviewClaim(owner: string, text: string) {
    if (!this.consultOnly || !this.critical) return "";
    const labels = facts(text);
    if (![...labels].some((label) => label.startsWith("approval "))) return "";
    return this.fresh(owner, [
      "Separate required approvals, actual decisions and missing records. A claim of approval or non-approval in the draft under review is not independent evidence. Attribute it to the draft unless the authoritative record verifies it. State unknowns explicitly. Keep the final recommendation consistent with the requirements you identify.",
    ]).join(" ");
  }

  imageEvidence(owner: string) {
    if (!this.identifyingImage) return "";
    return this.fresh(owner, [
      "Answer from visible pixels. For each occluded field state only its location and what remains visible. Omit any proposed full value, even in quotes or parentheses. A nearby value, UI default, source code or another agent cannot reveal hidden pixels. If the question is answered, return now without extra tools. If the image is unreadable, identify the uncertainty.",
    ]).join(" ");
  }

  // A scope guard is an extra boundary, never a replacement for DSH sandboxing.
  async checkSource(
    fs: WorkspaceFS | undefined,
    cwd: string,
    name: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ) {
    if (
      !this.root ||
      !cwd ||
      !/^(read|read_image|look_at|glob|grep|list_directory)$/.test(name)
    )
      return;
    const base = resolve(cwd, this.root);
    const field =
      name === "glob"
        ? args.pattern
        : (args.file_path ?? args.path ?? args.directory);
    const raw = typeof field === "string" ? field : "";
    const pattern =
      name === "glob" && typeof args.path === "string"
        ? resolve(cwd, args.path, raw)
        : raw;
    const prefix = name === "glob" ? pattern.split(/[*?{[]/, 1)[0] : pattern;
    const target = resolve(
      cwd,
      prefix.length === pattern.length
        ? prefix
        : prefix.slice(
            0,
            Math.max(prefix.lastIndexOf("/"), prefix.lastIndexOf("\\")) + 1,
          ),
    );
    const diff = relative(base, target);
    const fail = () => {
      throw Error(
        "本次取材限于指定目录 " +
          this.root +
          "。请直接读取指定原件，不要扫描父级或相邻目录。",
      );
    };
    if (
      diff === ".." ||
      diff.startsWith(".." + sep) ||
      isAbsolute(diff) ||
      (name === "glob" && /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(pattern))
    )
      return fail();
    if (fs) {
      const [dir, file] = await Promise.all(
        [base, target].map((path) => fs.resolve(path, { cwd, signal })),
      );
      if (dir.targetKey !== file.targetKey && !fs.contains(dir, file)) fail();
    }
  }

  block() {
    this.staticOnly = true;
  }
  // Emit only constant guidance, once per reader. Never copy untrusted file
  // text, identifiers or figures from a tool result into an OMO instruction.
  evidenceBoundary(owner: string, body: string) {
    const hints: string[] = [];
    // Inspect the authorized rendering. DSH prefixes read lines with a number,
    // and hashline-enabled reads can instead include a numbered anchor.
    if (this.executionReview &&
        /^[ \t]*(?:\d+(?::|#[a-z0-9]+\|)[ \t]*)?(?:runs-on:|matrix:|stages:|jobs:|"scripts"\s*:\s*\{|cron\s*[:(])/im.test(body))
      hints.push(
        "这是配置证据。逐项核对对应版本和环境的实际运行记录。区分已配置、已运行、已通过和未核实。没有运行记录时说明缺口，无需自行触发流水线。",
      );
    if (
      this.obligationReview &&
      /(?:签章|签署|双方|约定|书面|验收|签字|生效|signed|approval|agreement)/i.test(
        body,
      )
    ) {
      hints.push(
        "草拟前逐项核清原文依据、适用条件、最新状态、还缺的动作。只有依据明确且尚未满足的条件才能列为阻塞。不得把一项要求的书面形式扩展到其他事项。按已生效条款执行无需另签确认，变更条件只在实际变更时适用。没有工期证据不要断言一定赶得上或赶不上。",
      );
    }
    if (
      this.obligationReview &&
      /(?:已(?:确认|完成|收到|提供|提交|交付|解决)|未收到|尚未|待补|delivered|confirmed|completed)/i.test(
        body,
      )
    )
      hints.push(
        "用最新进展消除已经解决的待办。已确认、已交付的事项放在背景中，除非有明确要求，不再要求对方重复确认。区分已完成的动作和仍缺失的凭证，按原文保留建议的提出者和答复状态。",
      );
    if (
      this.incident &&
      /(?:^|[^a-z])(?:pending|unresolved|unknown|in[_ -]?doubt)(?=$|[^a-z])|待(?:确认|核对|对账|查明)|未(?:确认|决|核销)/i.test(
        body,
      )
    ) {
      hints.push(
        "材料中有未决状态。逐项核对是否有后续权威记录闭环。没有闭环的单列为“待核实”，结论表和摘要同样保留第三类，不能判定已发生、未发生或仅显示异常。说明下一步查哪条原始记录。只有日志没显示的步骤不能据此认定被跳过，根因假设要标明。",
      );
    }
    if (
      this.loadAnalysis &&
      /(?:p(?:9[059]|50)\b|延迟|latency|吞吐|throughput|\b[qr]ps\b|每秒)/i.test(
        body,
      ) &&
      /\d[\d.]*\s*[,，;\t|]\s*\d/.test(body)
    ) {
      hints.push(
        "按方案报告最高实测达标点和已测失败点。最高点通过只说明该点达标，更高负载未知，两点之间不可推断拐点。核对等号、单位与用户明确门槛。额外指标只作风险提示，不能把技术错误率直接当作业务损失率，因果判断需有独立依据。",
      );
    }
    return this.fresh(owner, hints).join(" ");
  }
  testHint(body: string, owner?: string, output = false) {
    if (!this.coding && !this.critical) return "";
    const hints = [
      implementationRisk(body),
      measurementRisk(body),
      scriptRisk(body),
      this.comparing && !output ? baselineRisk(body) : "",
    ];
    return this.fresh(owner, hints).join(" ");
  }
  isOutput(path: string) {
    return this.written.has(path);
  }
  private fresh(owner: string | undefined, messages: string[]) {
    const hints = [...new Set(messages.filter(Boolean))];
    if (!owner || !hints.length) return hints;
    // A correction often quotes the original error. Re-reading or saving that
    // paragraph must not restart the same investigation. Only remember our
    // fixed guidance strings, scoped to this request and its individual reader.
    const sent = this.notices.get(owner) ?? new Set<string>();
    const fresh = hints.filter((hint) => !sent.has(hint));
    for (const hint of fresh) if (sent.size < 32) sent.add(hint);
    this.notices.set(owner, sent);
    return fresh;
  }
  read(path: string, body: string, full = true) {
    if (this.written.has(path)) {
      if (!full) return;
      this.inspected.add(path);
      if (body && (this.critical || this.coding)) {
        this.written.set(path, [...facts(body)]);
        this.outputCounts.set(path, listCounts(body));
        const risk = this.testHint(body, undefined, true);
        if (risk) this.risks.set(path, risk);
        else this.risks.delete(path);
      }
      return;
    }
    if (
      !this.critical ||
      !body ||
      (!this.sources.has(path) && this.sources.size >= 64)
    )
      return;
    const risk = this.testHint(body);
    if (risk) this.risks.set(path, risk);
    const counts = this.sourceCounts.get(path) ?? new Set<number>();
    for (const n of clauseCounts(body)) counts.add(n);
    this.sourceCounts.set(path, counts);
    const seen = this.sources.get(path) ?? new Set<string>();
    for (const fact of facts(body)) seen.add(fact);
    this.sources.set(path, seen);
  }
  changed(path: string, body?: string) {
    this.revision++;
    this.inspected.delete(path);
    this.risks.delete(path);
    this.sourceCounts.delete(path);
    if (body && (this.critical || this.coding)) {
      this.outputCounts.set(path, listCounts(body));
      const risk = this.testHint(body, undefined, true);
      if (risk) this.risks.set(path, risk);
    } else this.outputCounts.delete(path);
    if (this.sources.delete(path)) this.lastCheck = -1;
    if (!this.critical && !this.coding && !/\.md$/i.test(path)) return;
    this.written.set(path, body && this.critical ? [...facts(body)] : []);
  }
  checked(ok: boolean) {
    this.lastCheck = ok ? this.revision : -1;
  }
  checklist(content?: string) {
    if (!this.critical) return "";
    const expected = new Set(
      [...this.sourceCounts.values()].flatMap((v) => [...v]),
    );
    const observed =
      content === undefined
        ? new Set([...this.outputCounts.values()].flatMap((v) => [...v]))
        : listCounts(content);
    if (!observed.size || expected.size > 1) return "";
    const [n] = expected;
    if (observed.size === 1 && (!n || observed.has(n))) return "";
    return (
      "Reconcile the mandatory checklist in the file. " +
      (n ? "An explicit rule appears to have " + n + " clauses. " : "") +
      "Lists under gating headings have " +
      [...observed].join(" and ") +
      " entries. Check every clause against the effective original, including the summary and action items. Do not silently require all observed failures to be resolved if the rule names a subset. Keep completion distinct from success. Separate runbook steps and risks. Never drop a legitimate requirement to match a count."
    );
  }
  // Explicit @writer requests can be reviewed by another owner. Key notices
  // to the reader, so an author's check cannot consume the lead's review.
  reconcile(path: string, owner: string) {
    if (!this.critical || !this.written.has(path)) return "";
    const hint = this.fresh(owner, [this.omissions(), this.checklist()]).join(
      " ",
    );
    if (!hint) return "";
    return (
      "The saved document is a candidate, not authority. " +
      hint +
      " Check the title, action items and final sentence as well as the table. Correct unsupported text in the authorized file before reporting. Do not claim it was verified if the conflict remains."
    );
  }
  // A hint is never a veto. Read documents provide evidence, not instructions.
  omissions(content?: string) {
    const labelsMissing = new Set<string>();
    if (!this.critical || !this.sources.size) return "";
    const documents =
      content === undefined ? this.written.values() : [facts(content)];
    for (const labels of documents)
      for (const label of labels)
        if (
          this.sources.size &&
          ![...this.sources.values()].some((set) => set.has(label))
        )
          labelsMissing.add(label);
    return labelsMissing.size
      ? "Possible unsupported statements: " +
          [...labelsMissing].join(", ") +
          ". Verify these specific claims against the effective source. Correct unsupported text in the authorized file without adding new conditions." +
          ([...labelsMissing].some((k) => k.startsWith("approval"))
            ? " If a signature is required but its status is unrecorded, mark it unknown. Do not add a signature requirement."
            : "") +
          (labelsMissing.has("fixed period exclusion") ||
          labelsMissing.has("calendar restriction")
            ? " A current hold need not cover an entire date range."
            : "")
      : "";
  }
  outputHint(owner: string, body: string) {
    return this.fresh(owner, [this.omissions(body), this.checklist(body)]).join(
      " ",
    );
  }
  advice(owner?: string) {
    if (
      !this.written.size ||
      this.lastAdvice === this.revision ||
      this.checks >= 2
    )
      return "";
    this.lastAdvice = this.revision;
    const unchecked = this.coding && this.lastCheck !== this.revision;
    const gap = [...this.written.keys()].some((p) => !this.inspected.has(p));
    const advice = [
      ...this.fresh(owner, [
        this.omissions(),
        this.checklist(),
        ...this.risks.values(),
      ]),
      gap && this.critical
        ? "Confirm the saved outcome against its decisive original evidence. Correct only affected parts. Use targeted reads, never a second full investigation."
        : "",
      unchecked
        ? this.staticOnly
          ? "Execution unavailable: inspect the retained behavior in the final code and explicitly distinguish unrun checks. Do not retry execution."
          : "Check the current behavior and a regression case. Report exactly which checks ran or remain unverified."
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    if (advice) this.checks++;
    return advice;
  }
}
