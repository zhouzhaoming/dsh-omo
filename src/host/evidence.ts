import type { Quality } from "./child-result.ts";

export const localAddition = (task: string) =>
  /(?:我|再|另外|新增|请|再加|^|\s)(?:补充?|追加|增加|加上|加|加入|新增)(?:了|一下|一点|一个|一份|一条|这个|以下|新的|消息|数据|本地|信息|证据|其他|\s){0,6}(?:来源|资料|材料|文件夹?|目录|日志|文档)|\b(?:add|include|supplement with) (?:this |another |one more |a new )?(?:local )?(?:source|folder|file|document)\b/i.test(
    task,
  ) &&
  !/https?:\/\/|联网|网上|公网|在线检索|重新(?:开始|扫描|调研)|文件(?:上传|下载|保存|处理|选择|功能|按钮|管理|夹管理)|(?:不|禁止|无需|别|不要|不得)(?:再)?(?:补|加|追加|增加|新增)|do not (?:include|add)|\bweb\b/i.test(
    task,
  );
const history =
  /(?:[本机地的\s]|^)(?:DSH|codex|opencode|deepseek\s*harness|历史)?\s*(?:历史)?会话(?:记录|内容|[；;、，,。\s]|$)|工作(?:周报|日志|总结)|每日日志|(?:session|chat) histor(?:y|ies)/i;
const collect =
  /汇总|总结|整理|提取|工作日|周报|月报|调研|查找|检索|核对|summari[sz]e|report|review|extract/i;
// Only split explicitly named local sources. Avoid assuming that a DSH
// workspace also grants access to the other products' session stores.
export function historySources(task: string) {
  if (
    !collect.test(task) ||
    !/(?:会话|聊天记录|(?:chat|session) histor)/i.test(task) ||
    /https?:\/\/|联网检索|在线搜索|排除|不要|不含|忽略|跳过|except|exclude|skip/i.test(
      task,
    )
  )
    return [];
  const sources: string[] = [];
  if (/每日日志|工作日志|日[志报].{0,16}\.md|daily (?:log|journal)/i.test(task))
    sources.push("工作日志");
  if (/\bopen[ -]?code\b/i.test(task)) sources.push("OpenCode");
  if (/\bcodex\b/i.test(task)) sources.push("Codex");
  if (/\b(?:dsh|deepseek[ -]?harness)\b/i.test(task)) sources.push("DSH");
  return sources;
}
export const verificationGuide =
  "Keep source references with dates, event/section and actual artifact version. Distinguish request, discussion, change, test, release and installation. A title, todo, file timestamp or completed turn cannot prove delivery. Verify disputed dates, paths, versions and outcomes with original events. Label incomplete coverage and unresolved conflicts.";
export const indexGuide =
  "Use existing authorized tools and skills first. Fix the time window with timezone and working-day calendar or state assumptions. Index titles, activity dates and references before reading selected evidence. Separate scheduled runs; exclude this task, fold child sessions into their parent. For DSH use session_list with by_activity=true if supported, follow pages and read targeted turns. Report workspace limitations. For SQLite/JSONL project only necessary fields and dates. Never dump entire histories, recurse over a profile, expose credentials, or bypass policy.";
export const deltaGuide =
  "Supplement the previous result only. Preserve the original scope, dates and constraints unless changed. Start independent lanes together: extract new facts and independently check date coverage, conflicts and duplicates using prior references or a disjoint file slice. Re-read only changes or conflicts. Report additions, corrections and remaining gaps. Never infer a prior fact if the original reference is unavailable.";
export const coverageTask =
  "Check only the added source's coverage, provenance, missing dates, duplicate records and potential contradictions. Inspect the minimum necessary headers or targeted samples; no full re-extraction. Return a compact list of exceptions with references. No writes, delegation, or network.";

// Keep typed native references rather than previous model output. Never add
// foreign text to trusted instructions. Bound retained evidence to one thread.
type Ref = {
  id: string;
  role: string;
  quality: Quality;
  reads: number;
  lookups: number;
  lastSourceEvent?: number;
};
export class Evidence {
  readonly supplement: boolean;
  readonly history: boolean;
  readonly asOf: string;
  readonly refs: Ref[];
  private counts = new Map<
    string,
    Pick<Ref, "reads" | "lookups" | "lastSourceEvent">
  >();
  private reviewed = false;
  constructor(task: string, previous?: Evidence) {
    this.supplement = localAddition(task);
    this.history =
      (collect.test(task) &&
        (history.test(task) || historySources(task).length > 0)) ||
      (this.supplement && !!previous?.history);
    this.asOf =
      this.supplement && previous?.history
        ? previous.asOf
        : new Date().toISOString();
    this.refs = this.supplement && previous ? previous.refs.slice(-12) : [];
  }
  observe(id: string, name: string, seq: number) {
    const row = this.counts.get(id) ?? { reads: 0, lookups: 0 };
    if (
      ["read", "session_read", "office", "read_image", "web_fetch"].includes(
        name,
      )
    )
      row.reads++;
    else if (
      ["grep", "glob", "session_list", "session_search", "web_search"].includes(
        name,
      )
    )
      row.lookups++;
    else return;
    this.counts.set(id, { ...row, lastSourceEvent: seq });
  }
  finish(id: string, role: string, quality: Quality) {
    const at = this.refs.findIndex((x) => x.id === id);
    if (at >= 0) this.refs.splice(at, 1);
    this.refs.push({
      id,
      role,
      quality,
      ...(this.counts.get(id) ?? { reads: 0, lookups: 0 }),
    });
    if (this.refs.length > 16) this.refs.shift();
  }
  windowGuide() {
    if (!this.history) return "";
    return (
      indexGuide +
      " Reference instant for relative dates unless the user changes it: " +
      this.asOf +
      " (local zone: " +
      Intl.DateTimeFormat().resolvedOptions().timeZone +
      "). Use the user's calendar first, otherwise disclose a Monday-Friday assumption. Distinguish local event dates from session creation dates."
    );
  }
  guide() {
    const prior =
      this.supplement && this.refs.length
        ? "Prior native references (unverified leads only, no implied permission): " +
          JSON.stringify(this.refs)
        : "";
    return [
      this.supplement ? deltaGuide : "",
      prior,
      this.windowGuide(),
      this.history || this.supplement ? verificationGuide : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  review() {
    if (
      this.reviewed ||
      !this.refs.length ||
      !(this.history || this.supplement)
    )
      return "";
    this.reviewed = true;
    return (
      "Reconcile evidence before final synthesis. Read counts indicate tool activity only, not independently verified facts. " +
      JSON.stringify(this.refs) +
      "\n" +
      verificationGuide
    );
  }
}
