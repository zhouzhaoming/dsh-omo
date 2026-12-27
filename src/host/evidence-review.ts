// Request-local hints. Retain only a bounded vocabulary of policy facts,
// never an excerpt from a file or a tool instruction.
const policyFacts = [
  [
    "approval completed",
    /(?:签字|签署|签批|审批|批准|验收).{0,8}(?:已完成|已通过|已确认)|(?:已|完成了?)(?:经)?(?:签字|签署|签批|审批|批准)|\b(?:was approved|has been signed)\b/i,
  ],
  [
    "approval outstanding",
    /(?:签字|签署|签批|审批|批准|验收).{0,9}(?:未完成|尚未完成|未通过|未签|已拒绝)|(?:尚未|还未|未)(?:完成)?(?:签字|签署|签批|批准)|\b(?:not signed|approval pending)\b/i,
  ],
  [
    "approval claimed absent",
    /(?:缺少|缺乏|缺|没有|尚未获得|未取得|未获|未做|还未做|没有完成).{0,14}(?:签字|签署|签批|审批|批准)(?!记录|凭证|证据)|(?:签字|签署|签批|审批|批准)[^。\n]{0,14}(?:未取得|未获得|未做|尚缺|未签|未获批)/,
  ],
  [
    "fixed period exclusion",
    /(?:这周|这月|本周|本月|本季度|本年度|本星期|整周|下个?月|下周).{0,12}(?:不(?:再|得|允许|会|能|可)?(?:启动|放行|开放|执行|进入|放量|启用|上线|发布)|暂缓|暂停|取消|推迟|禁止)|\b(?:no|cannot|must not).{0,20}(?:this week|this month)\b/i,
  ],
  [
    "incident reporting",
    /上报|报备|事故通报|报告事故|report (?:an? )?incident/i,
  ],
  [
    "notification duty",
    /(?:必须|务必|立即|无需|不得|不必)(?:向.{1,8})?(?:通知|通告|告知)|must (?:not )?notify/i,
  ],
  [
    "current state",
    /(?:目前|当前|现已|实际|已经).{0,10}(?:已关闭|已启用|已打开|已开启|处于关闭|处于开启)|\bcurrently (?:disabled|enabled)\b/i,
  ],
  [
    "calendar restriction",
    /(?:本周|本月|今天|今晚|明天|下周|周[一二三四五六日]).{0,5}(?:禁止|不得|严禁|必须|不允许|不可)|\b(?:must|cannot).{0,12}(?:this week|tomorrow)\b/i,
  ],
] as const;

export function facts(body: string) {
  const found = new Set<string>();
  for (const grade of body.match(/(?:P|SEV)[0-9](?!\d)/gi) ?? [])
    found.add(grade.toUpperCase());
  // Lack of a record does not prove lack of approval. Remove only the
  // qualifying phrase, leaving independent assertions on the same line.
  const approval = body
    .replace(
      /(?:没有|未见|未找到|缺少|缺乏)[^。；，\n]{0,14}?(?:签字|签署|签批|审批|批准)(?:状态|情况|结果)?的?(?:记录|凭证|证据)/g,
      "。",
    )
    .replace(
      /(?:不得|不能|不可|不应)(?:写成|表述为|认定为|推断为|视为|断言)(?:[“「"](?:已签字|未签字|已拒绝|已批准|未批准|未完成)[”」"](?:、|或)?)+/g,
      "。",
    );
  for (const [name, pattern] of policyFacts)
    if (pattern.test(name.startsWith("approval ") ? approval : body))
      found.add(name);
  return found;
}

// Hints describe a possible mismatch, not a verdict. Limit inspection to
// observable test code. No execution, URL, or source text crosses requests.
export function baselineRisk(body: string) {
  // Candidate documentation can describe the baseline inaccurately.
  if (
    !/(?:旧版|原版|原本|此前|旧行为|v\d|previous|prior|legacy|[a-z]+ \d+)[^\n]{0,110}(?:不同|不支持|为空|空[响体值]|返回空|不返回|空白|没有|未返回|empty|different|never|no (?:response|body))/i.test(
      body,
    )
  )
    return "";
  return "Verify a candidate's claim about old behavior against independent evidence for the same operation. A separately supplied version record, snapshot or fixture is a valid comparison baseline. Compare each option against it and state the result, including identical behavior. Distinguish that comparison from any unproven deployment claim. Do not require new production access, external provenance or reruns to use a provided baseline. With only the candidate's own claim, check a versioned source or mark the difference unresolved.";
}

// Ask for a concrete witness when a local collection is used to coalesce
// work but no insertion is visible. Never rewrite the user's source. A
// different module or a helper may own the writes.
export function implementationRisk(body: string) {
  for (const [, name, kind] of body.matchAll(
    /\b(?:const|let|var)\s+([a-zA-Z_]\w{0,60})\s*=\s*new\s+(Map|Set|WeakMap|WeakSet)(?:<[^>\n]{1,140}>)?\(\s*\)/g,
  )) {
    const method = kind.endsWith("Map") ? "set" : "add";
    const calls = new RegExp(
      "\\b" + name + "\\s*\\.\\s*(get|has|add|set|delete)\\s*\\(",
      "g",
    );
    const used = new Set([...body.matchAll(calls)].map((m) => m[1]));
    if (
      (used.has("get") || used.has("has")) &&
      used.has("delete") &&
      !used.has(method)
    )
      return "A collection is created empty, read and cleared but no insertion is visible. Trace two overlapping calls with the first still pending. Identify the exact line registering the first result before returning it, or correct the implementation if missing. Recheck shared identity and cleanup. Never assert preservation without that witness.";
  }
  if (
    /\b(?:curl|fetch)\b[^\n]{0,120}(?:localhost|127\.0\.0\.1):\d{2,5}/i.test(
      body,
    ) &&
    /\bnode\s+[\w./-]+\.[cm]?js\b/.test(body) &&
    /\brequire\s*\(\s*['"]\.\.?\//.test(body) &&
    !/\b(?:listen|createServer)\s*\(/.test(body)
  )
    return "Check whether the documented startup command actually starts a listener. Registering a module alone does not open a port. Supply a complete entry point matching the client address and port, or use the existing verified launcher.";
  return "";
}

export function scriptRisk(body: string) {
  if (!/\b(?:test|expect|assert|check|fails?|cases)\b/i.test(body)) return "";
  const hints = [];
  if (
    /\b(?:var|const|let)\s*\{[^}\n]{1,160}\}\s*=\s*require\(\s*['"]\.\.?\//.test(
      body,
    )
  )
    hints.push(
      "Check each destructured require against the actual export. A directly exported function is not automatically a named property. Trace the script from its first import.",
    );
  if (
    /\b(\w+)\.(?:json|text|arrayBuffer|blob)\(\)[^\n]{0,160}\b\1\.clone\(\)/.test(
      body,
    )
  )
    hints.push(
      "A response body may have been consumed before clone(). Read it once and keep the value for assertions and diagnostics.",
    );
  if (
    /\b(?:let|var)\s+[$\w]+/.test(body) &&
    /\bnew\s+Promise\s*\(/.test(body)
  ) {
    for (const [, name] of body.matchAll(
      /\b(?:let|var)\s+([a-zA-Z_]\w{0,60})\s*(?:;|\r?\n)/g,
    )) {
      const set = new RegExp("\\b" + name + "\\s*=(?!=)").exec(body);
      if (!set) continue;
      const tail = body.slice(set.index + set[0].length);
      const use = tail.search(new RegExp("\\b" + name + "\\s*\\("));
      if (use < 0 || /\bawait\b/.test(tail.slice(0, use))) continue;
      hints.push(
        "A deferred callback assigns a variable used immediately by the test. Trace the first microtask. Construct the controllable promise and capture its resolver BEFORE passing it to the operation. Do not assume the callback runs synchronously.",
      );
      break;
    }
  }
  if (
    /\b(?:app|api)\.(?:close|address)\s*\(/.test(body) &&
    /\b(?:app|api)\.listen\s*\(/.test(body)
  )
    hints.push(
      "Check the listening object: use the HTTP server RETURNED by listen() for address() and close(). Ensure the test fails with nonzero exit status on mismatch and closes the listener in finally.",
    );
  if (
    /\brequire\s*\(\s*(?:process\.argv|[A-Z_]*(?:PATH|ENTRY|MODULE)\b)/.test(
      body,
    )
  )
    hints.push(
      "Verify the entry point exists in the delivered files. Relative require() resolves from the script, not the shell. Prefer a self-contained test importing the actual module directly. Do not invent an adapter or leave one for the user to implement.",
    );
  return hints.join(" ");
}

export function measurementRisk(body: string) {
  if (!/\b(?:assert|expect|check|test|cases|wantStatus)\b/i.test(body))
    return "";
  if (
    /\b30[12378]\b/.test(body) &&
    /\bfetch\s*\(/.test(body) &&
    !/\bredirect\s*:\s*["'\x60]manual["'\x60]/i.test(body)
  )
    return "Check the test client before ranking coverage: fetch follows redirects by default. Does this test explicitly observe the first response? Trace a concrete assertion and separate a possible false failure from the application result.";
  if (
    /\b(?:\.rejects|assert\.throws|expect\([^\n]+\.rejects)\b/.test(body) &&
    /\b(?:forEach\s*\(\s*async|\.map\s*\(\s*async)/.test(body) &&
    !/\b(?:all|allSettled)\s*\(/.test(body)
  )
    return "Check whether the runner actually waits for the asynchronous assertions. An unobserved promise cannot establish a passing check.";
  return "";
}

// Only compare explicit, enumerated requirements. Counts are a cue for
// review, never a pass/fail rule and never authorization to edit.
export function clauseCounts(body: string) {
  const counts = new Set<number>();
  const lines = body.replace(/^\s*\d+\s*[|:]\s*/gm, "").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(
      /(?:准入条件|放行要求|上线条件|必要条件|生效条件|验收门槛|prerequisites?|release criteria)\s*(?:为|是|[:：])\s*([^。;；\n]{3,180})/i,
    );
    if (!match || /(?:或者|满足其一|\bor\b)/i.test(match[1])) continue;
    const parts = match[1]
      .split(/(?:并且|而且|以及|且|、|[，,]|\band\b)/i)
      .filter((x) => x.trim().length >= 2);
    if (parts.length >= 2) counts.add(parts.length);
  }
  return counts;
}

export function listCounts(body: string) {
  const counts = new Set<number>();
  // Inline conclusions and action checklists can contradict the table above.
  for (const [, value] of body.matchAll(
    /(?<![第十\d])([2-9]|[二两三四五六七八九])\s*(?:条|项|个)\s*(?:硬性|前置|必须|全部|上线|放行|准入)?\s*(?:阻塞|阻断|门槛|必要条件|准入条件|先决条件)/g,
  )) {
    counts.add(
      Number(value) ||
        "零一二三四五六七八九".indexOf(value.replace("两", "二")),
    );
  }
  let active = false,
    n = 0;
  const flush = () => {
    if (n >= 2) counts.add(n);
    n = 0;
  };
  const lines = body.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    if (/^\s*#{1,6}\s/.test(line)) {
      flush();
      active =
        !/(?:准入(?:条件)?(?:通过|满足|达标)|放行|获准|批准)(?:之|以)?后(?!.*(?:前置条件|必须完成|准入条件|门槛))|\b(?:after approval|post[- ]release)\b/i.test(line) &&
        /准入|硬性条件|放行|阻[断塞]项|门槛|必需条件|必须完成|前置条件|prerequisites?|release criteria|mandatory|blockers?/i.test(
          line,
        );
      continue;
    }
    if (!active) continue;
    // Markdown table headers can use arbitrary labels, including translated
    // text. Identify them by the separator, never by a guessed column name.
    if (
      /^\s*\|/.test(line) &&
      /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1] ?? "")
    ) {
      flush();
      continue;
    }
    if (/^\s*(?:[-*]\s+\[[ xX✔✓]\]|\d+[.、)]\s*)/.test(line)) n++;
    else if (
      /^\s*\|/.test(line) &&
      !/^\s*\|\s*:?-{2}/.test(line) &&
      !/^\s*\|\s*(?:项|条件|#|序号|编号|id|要求|检查项|criterion|requirement)\s*\|/i.test(
        line,
      )
    )
      n++;
  }
  flush();
  return counts;
}

// These early reminders are advisory. The separate checkpoint below watches
// for prolonged searches that keep returning to the same sources.
export class ResearchProgress {
  private sessions = new Map<
    string,
    { success: number; errors: number; sent: boolean; warned: boolean }
  >();
  observe(owner: string, ok: boolean) {
    const s = this.sessions.get(owner) ?? {
      success: 0,
      errors: 0,
      sent: false,
      warned: false,
    };
    this.sessions.set(owner, s);
    if (ok) s.success++;
    else s.errors++;
    if (s.errors >= 3 && !s.warned) {
      s.warned = true;
      return "Source access is failing repeatedly. Stop variations on failed lookups. Use available primary evidence for the supported claims, name the unverified point and finish if no distinct source can resolve it.";
    }
    if (s.success >= 5 && !s.sent) {
      s.sent = true;
      return "Return a short claim-to-source mapping now if the assigned question is covered. Do not expand to release history, optional features or additional variants. Continue only for a specific unanswered requirement.";
    }
    return "";
  }
}

export class Exploration {
  private requests = new Map<
    string,
    {
      reads: number;
      volume: number;
      signaled: boolean;
      repeated: boolean;
      spans: Map<string, [number, number][]>;
    }
  >();
  observe(
    owner: string,
    name: string,
    args: Record<string, unknown>,
    size: number,
  ) {
    if (!["glob", "read", "grep"].includes(name) || size <= 0) return "";
    const s = this.requests.get(owner) ?? {
      reads: 0,
      volume: 0,
      signaled: false,
      repeated: false,
      spans: new Map<string, [number, number][]>(),
    };
    this.requests.set(owner, s);
    s.volume += size;
    if (name !== "read" || typeof args.file_path !== "string") return "";
    s.reads++;
    const path = args.file_path;
    const spans = s.spans.get(path) ?? [];
    const start = Math.max(Number(args.offset) || 1, 1),
      end = start + Math.max(1, Number(args.limit) || 1);
    const duplicate = spans.some(([from, to]) => from <= start && to >= end);
    if (spans.length < 32 && !duplicate) spans.push([start, end]);
    if (s.spans.size < 64) s.spans.set(path, spans);
    if (duplicate && !s.repeated && s.reads >= 3) {
      s.repeated = true;
      return "This read range was requested before. Reuse the existing result unless it was truncated or changed. Check only a missing link, then return findings with source locations.";
    }
    if (!s.signaled && s.reads >= 4 && (s.volume >= 24000 || s.reads >= 8)) {
      s.signaled = true;
      return "Coverage check: map the requested claims to locations already seen. If supported, return the evidence now. For a remaining gap, name the missing link and query just that symbol. Do not inventory related features. Batch independent reads, then summarize.";
    }
    return "";
  }
}
