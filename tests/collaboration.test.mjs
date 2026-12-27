import { test } from "node:test";
import assert from "node:assert/strict";
import { Delivery } from "../src/host/delivery.ts";
import { Verification, requiresApproval } from "../src/host/verification.ts";
import { UlwRound, summarizeUlw } from "../src/host/ulw.ts";
import { Continuations } from "../src/host/continuation.ts";
import { SearchCheckpoint } from "../src/host/search-checkpoint.ts";
import { ChildTransport } from "../src/host/child-result.ts";

const signal = new AbortController().signal;
const foreground = () =>
  Promise.resolve({
    session_id: "sync",
    output: JSON.stringify({ stopReason: "completed", output: "evidence" }),
  });
for (const outcome of ["resolve", "reject"]) {
  test(
    "background activation is not a receipt and capacity follows " + outcome,
    async () => {
      const wave = new UlwRound("compare", 1, { limit: 1, running: 0 });
      const done = Promise.withResolvers();
      await wave.admit(
        "librarian",
        undefined,
        "ref",
        "scope A",
        signal,
        async () => ({ session_id: "async" }),
        () => done.promise,
      );
      assert.equal(wave.children.length, 0);
      assert.equal(
        await summarizeUlw(
          { limit: 1, running: 1 },
          signal,
          wave.children,
          () => assert.fail(),
        ),
        undefined,
      );
      let started = false;
      const second = wave.admit(
        "explore",
        undefined,
        "local",
        "scope B",
        signal,
        () => {
          started = true;
          return foreground();
        },
      );
      await new Promise((r) => setImmediate(r));
      assert.equal(started, false);
      done[outcome]();
      await second;
      assert.deepEqual(
        wave.children.map((c) => c.id),
        ["sync"],
      );
    },
  );
}
test("already settled background run releases slot without synthesizing an empty reply", async () => {
  const wave = new UlwRound("check", 1, { limit: 1, running: 0 });
  await wave.admit(
    "librarian",
    undefined,
    "a",
    "a",
    signal,
    async () => ({ session_id: "a" }),
    () => undefined,
  );
  await wave.admit("explore", undefined, "b", "b", signal, foreground);
  assert.equal(wave.children.length, 1);
});
test("queued cancellation cannot start another child or leak its place", async () => {
  const wave = new UlwRound("audit", 1, { limit: 1, running: 0 });
  const done = Promise.withResolvers(),
    controller = new AbortController();
  await wave.admit(
    "librarian",
    undefined,
    "a",
    "a",
    signal,
    async () => ({ session_id: "a" }),
    () => done.promise,
  );
  const queued = wave.admit(
    "explore",
    undefined,
    "b",
    "b",
    controller.signal,
    () => assert.fail(),
  );
  controller.abort();
  await assert.rejects(queued, { name: "AbortError" });
  done.resolve();
  await wave.admit("explore", undefined, "b", "b", signal, foreground);
});
test("host denial silences only synthetic todos, not independent evidence checks", () => {
  const c = new Continuations();
  c.observe("a", "turn/start", {});
  c.suspend("a");
  c.observe("a", "todo/write", {
    todos: [{ status: "pending", content: "run" }],
  });
  assert.equal(c.next("a", 3), undefined);
  assert.equal(c.held("a"), false);
  c.observe("a", "turn/start", {});
  c.observe("a", "todo/write", {
    todos: [{ status: "pending", content: "new" }],
  });
  assert.equal(c.next("a", 3).length, 1);
  const d = new Delivery("修改代码，验收");
  d.start("kid", "explore");
  d.sandboxBlocked("kid", "wd");
  d.end({ id: "kid", role: "explore" }, "completed", "");
  assert.deepEqual(d.missing(), []);
  assert.equal(d.results[0].quality, "blocked");
  d.observe("write", { file_path: "a.ts", content: "x" }, true);
  assert.match(d.review(false), /Execution unavailable/);
  assert.equal(d.review(false), "");
});
test("explicit writer receives targeted source verification without another assignment", () => {
  const d = new Delivery("@writer 根据资料起草上线准入决策单");
  d.observe(
    "read",
    { file_path: "qa.md" },
    true,
    undefined,
    "writer",
    undefined,
    "P0 未清零",
  );
  d.observe(
    "write",
    { file_path: "out.md", content: "P0 and P1" },
    true,
    undefined,
    "writer",
  );
  assert.match(d.review(true), /P1/);
  assert.equal(d.review(true), "");
  d.observe("edit", { file_path: "out.md" }, true, undefined, "writer", "P0");
  d.observe("read", { file_path: "out.md" }, true);
  assert.equal(d.review(true), "");
});
test("only the final revision can be checked, even for solo work", () => {
  const v = new Verification("独自修复代码");
  v.changed("a.ts");
  v.checked(true);
  assert.equal(v.advice(), "");
  v.changed("a.ts");
  assert.match(v.advice(), /regression/);
  assert.equal(v.advice(), "");
});
test("limited source set blocks sibling documents and broad searches but not general repository analysis", async () => {
  const v = new Verification(
    "在 .cases/client-a 目录交付。依据该目录里的 policy.md 和 cases.json 生成 report.md。",
  );
  assert.equal(v.root, ".cases/client-a");
  const check = (name, args) =>
    v.checkSource(undefined, process.cwd(), name, args, signal);
  await check("read", { file_path: ".cases/client-a/policy.md" });
  await check("glob", { pattern: ".cases/client-a/**" });
  await assert.rejects(
    check("read", { file_path: ".cases/client-a/../client-b/policy.md" }),
  );
  await assert.rejects(check("glob", { pattern: ".cases/**" }));
  assert.equal(
    new Verification("在 outputs 目录保存文件，基于实际项目进行分析").root,
    undefined,
  );
  assert.equal(new Verification("根据 release 里的资料做交接").root, "release");
});
test("ordinary analysis remains available to waiting Atlas", () => {
  assert.equal(
    requiresApproval("按本次会话已批准的计划生成 handover.md"),
    true,
  );
  assert.equal(requiresApproval("解释计划为什么不能执行，分析实现依据"), false);
});
test("approval requirements are not a record of approval, denial, or reporting duties", () => {
  const v = new Verification("整理上线准入决策单");
  v.read("policy.md", "需负责人签字后放行，P0 须清零。");
  const hint = v.omissions(
    "签字未完成，本周不得开放，发生问题不上报。P0 和 P1 清零",
  );
  assert.match(hint, /approval outstanding/);
  assert.match(hint, /incident reporting/);
  assert.match(hint, /calendar restriction/);
  assert.match(hint, /P1/);
  assert.doesNotMatch(hint, /P0/);
  assert.equal(v.omissions("需负责人签字，签字状态未知。P0"), "");
  v.read("policy.md", "负责人签字未完成。");
  assert.equal(v.omissions("签字未完成，P0"), "");
  v.changed("policy.md", "签字未完成");
  assert.equal(v.omissions("签字未完成"), "");
});
test("review alone cannot be promoted into a change plan", () => {
  for (const q of [
    "@momus 请审一下执行计划能否落地",
    "@metis 还缺哪些需求？",
    "只评审这个方案",
  ])
    assert.equal(new Verification(q).consultOnly, true, q);
  for (const q of [
    "请按计划交付代码和文档",
    "@momus 评审并生成变更计划",
    "@metis 找到缺口后，请制定计划",
    "请检查计划后实施",
  ])
    assert.equal(new Verification(q).consultOnly, false, q);
});
test("scope handles quoted input directories, mixed sources and glob prefix escapes", async () => {
  const v = new Verification("请根据 “交接 资料” 目录里的原件整理决策单");
  assert.equal(v.root, "交接 资料");
  await v.checkSource(
    undefined,
    process.cwd(),
    "glob",
    { path: "交接 资料", pattern: "*.md" },
    signal,
  );
  await assert.rejects(
    v.checkSource(
      undefined,
      process.cwd(),
      "glob",
      { pattern: "交接 资料*/a.md" },
      signal,
    ),
  );
  await assert.rejects(
    v.checkSource(
      { resolve: async (path) => ({ targetKey: path }), contains: () => false },
      process.cwd(),
      "read",
      { file_path: "交接 资料/link/file" },
      signal,
    ),
  );
  assert.equal(
    new Verification("根据 cases 里的材料，以及 extra/ops.md 做判断").root,
    undefined,
  );
  assert.equal(
    new Verification("根据 a 里的资料和 b 中的资料总结").root,
    undefined,
  );
  assert.equal(
    new Verification("根据 a 里的数据，联网查其他依据").root,
    undefined,
  );
});
test("measurement hints target the observed test, expire on change and never count as execution", () => {
  const v = new Verification("合入评审，比较两个客户端升级实现");
  const sample =
    "const cases = [[301, url]]; const res = await fetch(url); assert.equal(res.status,wantStatus)";
  assert.match(v.testHint(sample), /first response/);
  assert.equal(
    v.testHint(sample.replace("fetch(url)", 'fetch(url,{redirect:"manual"})')),
    "",
  );
  assert.equal(v.testHint("fetch('/items/301')"), "");
  assert.match(
    v.testHint("items.forEach(async x => { await assert.rejects(read(x)) })"),
    /asynchronous/,
  );
  assert.equal(new Verification("讲个笑话").testHint(sample), "");
  v.read("verification.js", sample);
  v.changed("result.md", "preliminary");
  assert.match(v.advice(), /first response/);
  v.changed("verification.js", "new test");
  assert.doesNotMatch(v.advice(), /first response/);
});

test("checklists distinguish table labels, ordinal numbers, unknown evidence and post-approval steps", () => {
  const v = new Verification("整理上线准入决策单");
  v.read("rule", "准入条件为已验收且无故障，负责人签字。");
  const rules =
    "## 准入条件\n| 放行规则原文 | 满足状态 |\n|:---|---:|\n" +
    "| 验收 | 是 |\n| 故障 | 否 |\n| 签字 | 未知 |\n";
  const controls =
    "## 仅在准入通过后使用的操作卡\n1. 开启\n2. 观察\n3. 统计\n4. 通知\n" +
    "这不是第四条准入条件。";
  assert.equal(v.checklist(rules + controls), "");
  assert.match(v.checklist(rules + "| 新增 | 是 |\n" + controls), /4 entries/);
  assert.match(v.checklist(rules + controls + "四项门槛均需通过。"), /(?:3 and 4|4 and 3)/);
  assert.equal(v.omissions("没有负责人二次签字情况的记录。不能写成“已签字”“未签字”或“已拒绝”。"), "");
  assert.match(v.omissions("没有签字记录。负责人未签字。"), /approval/);
});

test("reviewers attribute disputed authorization claims without treating the draft as proof", () => {
  const v = new Verification("@momus 审查上线计划的批准情况");
  assert.equal(v.reviewClaim("child", "签字状态待确认"), "");
  assert.match(v.reviewClaim("child", "负责人未做二次签字"), /independent/);
  assert.equal(v.reviewClaim("child", "已签字"), "");
  assert.match(v.reviewClaim("parent", "已签字"), /unknowns/);
  assert.equal(new Verification("分析代码").reviewClaim("r", "已批准"), "");
});

test("delivery summaries keep safety and eventual success separate even before expiry", () => {
  const v = new Verification("@oracle 评审异步清算系统的幂等与重试设计");
  assert.match(v.guide, /every attempt may fail/);
  assert.match(v.deliveryReview(), /before expiry/);
  assert.match(v.deliveryReview(), /reply is lost/);
  assert.match(v.deliveryReview(), /opening summary/);
  assert.equal(new Verification("@oracle 比较两套主题设计").deliveryReview(), "");
  assert.equal(new Verification("检查调试断点引起的崩溃").deliveryReview(), "");
  assert.ok(new Verification("检查发送消息后进程崩溃的处置").deliveryReview());
});

test("visual evidence reminders are per reader and preserve explicit requests for measurements", () => {
  const v = new Verification("图中标注遮挡了哪些文字？截图是 capture.png");
  assert.match(v.imageEvidence("reader"), /hidden pixels/);
  assert.equal(v.imageEvidence("reader"), "");
  assert.match(v.imageEvidence("lead"), /visible pixels/);
  for (const task of ["请测量截图里按钮的像素坐标", "修改代码使截图里的按钮可见", "核对财务凭证"])
    assert.equal(new Verification(task).imageEvidence("reader"), "");
});

test("inconsistent gating lists are flagged while risks outside them are left alone", () => {
  const v = new Verification("写容灾放行决策单");
  v.read("limits.md", "生效条件为双人复核且演练结束，确认备份后放行。");
  const body = "## 放行条件\n- [ ] 复核\n- [ ] 演练\n- [ ] 备份\n";
  assert.equal(v.checklist(body + "## 其他风险\n- [ ] 普通告警"), "");
  assert.match(v.checklist(body + "- [ ] 普通告警"), /3 clauses.*4 entries/);
  const second =
    body +
    "## 必需条件\n| 项 | 状态 |\n|---|---|\n| 复核 | 需 |\n| 演练 | 是 |";
  v.changed("out.md");
  v.read("out.md", second, false);
  assert.equal(v.checklist(), "");
  v.read("out.md", second, true);
  assert.match(v.advice(), /3 and 2/);
  v.changed("out.md", body);
  assert.equal(v.checklist(), "");
});
test("mixed web and local tasks stay in their named local tree without disabling the network", async () => {
  const v = new Verification(
    "查看 modules/beta 的现状，结合官方指南修复，在同目录留下说明",
  );
  assert.equal(v.root, "modules/beta");
  await assert.rejects(
    v.checkSource(
      undefined,
      process.cwd(),
      "glob",
      { pattern: "modules/**" },
      signal,
    ),
  );
  await assert.rejects(
    v.checkSource(
      undefined,
      process.cwd(),
      "read",
      { file_path: "modules/alpha/script.js" },
      signal,
    ),
  );
  await v.checkSource(
    undefined,
    process.cwd(),
    "web_fetch",
    { url: "https://example.org" },
    signal,
  );
  assert.equal(
    new Verification("比较 modules/a 与 modules/b 的现状，在同目录留总结").root,
    undefined,
  );
});
test("provider research notices remain advisory, bounded and scoped to the researcher", () => {
  const { research: r } = new Verification("调研仓库");
  for (let i = 0; i < 2; i++) assert.equal(r.observe("first", false), "");
  assert.match(r.observe("first", false), /distinct source/);
  assert.equal(r.observe("first", false), "");
  assert.equal(r.observe("second", false), "");
  for (let i = 0; i < 4; i++) assert.equal(r.observe("first", true), "");
  assert.match(r.observe("first", true), /mapping/);
  assert.equal(r.observe("first", true), "");
});
test("observable verification risks cover incompatible imports, consumed streams and one-sided claims", () => {
  const v = new Verification("迁移两个客户端");
  const test =
    "const { createApp } = require('./app'); assert.deepEqual(await r.json(), await r.clone().json())";
  assert.match(v.testHint(test), /export/);
  assert.match(v.testHint(test), /consumed/);
  assert.equal(
    v.testHint(
      "const createApp = require('./app'); assert.equal(await r.text(),'ok')",
    ),
    "",
  );
  assert.match(v.testHint("旧版接口返回空值，建议修改实现"), /independent/);
  assert.equal(new Verification("同步回执幂等").uncertainDelivery, true);
});
test("exploration notices are per owner and do not assume a repeated file is the same range", () => {
  const { exploration: e } = new Verification("仓库源码");
  const read = (id, offset) =>
    e.observe(id, "read", { file_path: "main.ts", offset, limit: 20 }, 6000);
  for (const offset of [1, 21, 41]) assert.equal(read("A", offset), "");
  assert.match(read("A", 61), /Coverage/);
  assert.equal(read("A", 81), "");
  assert.match(read("A", 41), /range/);
  assert.equal(read("B", 41), "");
  assert.equal(read("A", 41), "");
});

test("independent local files, a single large batch and a single large file can finish normally", () => {
  const e = new SearchCheckpoint("explore");
  for (let i = 0; i < 50; i++) e.observe("read", { file_path: "a" }, 3000);
  assert.equal(e.endStep(), false);
  assert.equal(e.notice(), "");
  for (let i = 0; i < 25; i++) {
    e.observe("grep", {}, 24);
    e.observe("read", { file_path: "b" + i }, 3000);
    assert.equal(e.endStep(), false);
    e.notice();
  }
  const single = new SearchCheckpoint("explore");
  for (let i = 0; i < 30; i++) {
    single.observe(
      "read",
      { file_path: "big", offset: i * 50 + 1, limit: 50 },
      2000,
    );
    assert.equal(single.endStep(), false);
  }
});
test("a child stuck on the same evidence returns a real final answer only after warning", () => {
  const e = new SearchCheckpoint("explore");
  for (let i = 0; i < 12; i++) {
    e.observe("grep", {}, 180);
    e.observe(
      "read",
      { file_path: i % 2 ? "a" : "b", offset: 2, limit: 8 },
      3000,
    );
    assert.equal(e.endStep(), false);
  }
  assert.equal(e.endStep(), false);
  assert.match(e.notice(), /hand back/);
  e.observe("read", { file_path: "a" }, 2500);
  assert.equal(e.endStep(), true);
  assert.match(e.notice(), /unverified/);
  assert.equal(e.endStep(), false);
  assert.equal(new SearchCheckpoint("explore").notice(), "");
});
test("new provider sources break prolonged lookup streaks; unsuccessful results do not count", () => {
  const s = new SearchCheckpoint("librarian");
  const check = (libraryId, size = 800) => {
    s.observe("mcp__context7__query-docs", { libraryId }, size);
    return s.endStep();
  };
  for (let i = 0; i < 10; i++) assert.equal(check("docs", 0), false);
  for (let i = 0; i < 7; i++) assert.equal(check("docs"), false);
  assert.match(s.notice(), /hand back/);
  assert.equal(check("other"), false);
  for (let i = 0; i < 6; i++) assert.equal(check("other"), false);
  assert.equal(check("other"), true);
});
test("native fetch handback waits for coverage, notice and repeated empty batches", () => {
  const page = (n) => ({ url: "https://docs.example/" + n });
  const s = new SearchCheckpoint("librarian");
  for (let i = 0; i < 10; i++) {
    s.failed("web_fetch");
    assert.equal(s.endStep(), false);
    assert.equal(s.notice(), "");
  }
  for (let i = 0; i < 8; i++) s.observe("web_fetch", page(i), 4000);
  assert.equal(s.endStep(), false);
  assert.match(s.notice(), /hand back/);
  const failure = () => {
    for (let i = 0; i < 10; i++) s.failed("web_fetch");
    return s.endStep();
  };
  assert.equal(failure(), false);
  assert.equal(failure(), false);
  s.observe("web_search", { query: "another provider" }, 25);
  assert.equal(failure(), false);
  s.observe("web_fetch", page(9), 200);
  assert.equal(failure(), false);
  assert.equal(failure(), false);
  assert.equal(failure(), false);
  assert.equal(failure(), true);
  assert.match(s.notice(), /unverified/);
  assert.equal(failure(), false);
});

test("many distinct pages and a single large parallel batch never force a stop", () => {
  const s = new SearchCheckpoint("librarian");
  for (let i = 0; i < 30; i++)
    s.observe("web_fetch", { url: "docs/" + i }, 4200);
  assert.equal(s.endStep(), false);
  assert.equal(s.notice(), "");
  for (let i = 30; i < 60; i++) {
    s.observe("web_fetch", { url: "docs/" + i }, 1000);
    assert.equal(s.endStep(), false);
    s.notice();
  }
});

test("transport backoff is local to the request, parent, role, category and selected model", () => {
  const guard = new ChildTransport();
  const m = { provider: "a", model: "image", reasoningEffort: "high" };
  const check = () => guard.route("one", "vision", undefined, m);
  const retry = (seq) => ({
    type: "llm/retry", seq, data: { failure: { code: "TRANSPORT" } },
  });
  const end = (code) => ({
    type: "turn/end", seq: 5, data: { reason: { kind: "error", error: { code } } },
  });
  guard.start("parallel", check());
  guard.start("first", check());
  guard.observe("first", retry(1));
  guard.observe("first", retry(2));
  assert.ok(check());
  guard.observe("first", end("TRANSPORT"));
  assert.throws(check, /线路/);
  assert.ok(guard.route("two", "vision", undefined, m));
  assert.ok(guard.route("one", "explore", undefined, m));
  assert.ok(guard.route("one", "vision", "custom", m));
  for (const attr of ["model", "provider", "reasoningEffort"])
    assert.ok(guard.route("one", "vision", undefined, { ...m, [attr]: "b" }));
  assert.ok(new ChildTransport().route("one", "vision", undefined, m));
  guard.observe("parallel", { type: "assistant/message", seq: 3, data: {} });
  assert.ok(check());
  for (const id of ["success", "duplicate", "aborted", "detached"]) {
    guard.start(id, check());
    guard.observe(id, retry(1));
    guard.observe(id, retry(id === "duplicate" ? 1 : 2));
    if (id === "success")
      guard.observe(id, { type: "assistant/message", seq: 3, data: {} });
    if (id === "detached") guard.forget(id);
    guard.observe(id, end(id === "aborted" ? "ABORTED" : "TRANSPORT"));
    assert.ok(check());
  }
});

test("verification catches deferred handles and startup mistakes in generated tests even outside a review", () => {
  const v = new Verification("修复异步逻辑");
  const code =
    "let done\nconst shared=lookup(() => new Promise(r=>{ done = r })); assert(shared); done(1)";
  assert.match(v.testHint(code), /microtask/);
  assert.equal(v.testHint(code.replace("done(1)", "await ready; done(1)")), "");
  assert.match(
    v.testHint("const { make } = require(ENTRY); assert(make)"),
    /entry point/,
  );
  assert.match(
    v.testHint("app.listen(0); assert(app.address()); app.close()"),
    /RETURNED/,
  );
  assert.equal(
    v.testHint(
      "const server = app.listen(0); assert(server.address()); server.close()",
    ),
    "",
  );
  v.changed("test.mjs", code);
  assert.match(v.advice(), /microtask/);
  v.changed("test.mjs", "assert(true)");
  assert.doesNotMatch(v.advice(), /microtask/);
});
test("a review evaluates a candidate against its sources; consultation stays read-only", () => {
  const v = new Verification("@momus 核准这份放行计划有没有增加门槛");
  assert.match(v.guide, /CLAIMS/);
  assert.equal(v.consultOnly, true);
  assert.doesNotMatch(new Verification("给我画个圆").guide, /CLAIMS/);
});
test("corrections quoting a disputed claim do not trigger the same investigation seven times", () => {
  const v = new Verification("评审两个迁移方案");
  const disputed = "旧版返回空值";
  assert.match(v.testHint(disputed, "writer"), /independent/);
  for (let i = 0; i < 7; i++)
    assert.equal(
      v.testHint("反例：" + disputed + " 的说法不正确", "writer"),
      "",
    );
  assert.match(v.testHint(disputed, "lead"), /independent/);
  assert.match(
    v.testHint("assert((await fetch(url)).status===301)", "writer"),
    /redirect/,
  );
  assert.match(
    new Verification("迁移").testHint(disputed, "writer"),
    /independent/,
  );
});
test("source and action discrepancies are checked on the saved revision for both readers", () => {
  const v = new Verification("@writer 根据材料写放行决策");
  v.read("policy.md", "放行要求为验收合格且无重大错误，负责人签字。");
  const draft =
    "本月不开放。缺少负责人签字。\n## 其他情况\n五项阻塞全清才可开通。";
  v.changed("card.md", draft);
  assert.match(v.reconcile("card.md", "author"), /fixed period exclusion/);
  assert.equal(v.reconcile("card.md", "author"), "");
  assert.equal(v.reconcile("policy.md", "lead"), "");
  const hint = v.reconcile("card.md", "lead");
  assert.match(hint, /approval claimed absent/);
  assert.match(hint, /3 clauses.*5 entries/);
  v.changed("card.md", "负责人签字未见记录，待核实。");
  assert.equal(v.reconcile("card.md", "lead"), "");
});
test("explicit approved restrictions stay valid, including nonblocking defect exceptions", () => {
  const v = new Verification("依据正式材料整理上线决策");
  const rule = "本周不开放。放行要求为工单办结且完成核验。";
  v.read("rule", rule);
  v.changed("card.md", rule + "\n## 普通问题\n- [ ] 改颜色\n- [ ] 改间距");
  assert.equal(v.reconcile("card.md", "lead"), "");
});
test("reads after patch detect missing registration even if execution was blocked", () => {
  const v = new Verification("修复查询期间的并发问题");
  const missing =
    "const flights = new Map(); const r=flights.get(k); flights.delete(k);";
  v.changed("lib.js");
  v.block();
  v.read("lib.js", missing);
  assert.match(v.advice(), /overlapping calls/);
  v.changed("lib.js", missing + "flights.set(k,pending);");
  assert.doesNotMatch(v.advice(), /overlapping calls/);
  assert.match(
    v.testHint("let set = new Set(); if(set.has(x)) set.delete(x)"),
    /insertion/,
  );
  assert.equal(v.testHint("const colors = new Map(); colors.get(k)"), "");
  assert.equal(
    v.testHint("const id = new Map(); id.get(x); id.set(x,y); id.delete(x);"),
    "",
  );
});
test("a documented local probe requires a working server entry", () => {
  const v = new Verification("修复服务并说明验收步骤");
  const sample =
    "require('./register.js')(app)\nnode start.js\ncurl http://localhost:6543/page";
  assert.match(v.testHint(sample), /listener/);
  assert.equal(v.testHint(sample + "\napp.listen(6543)"), "");
  assert.equal(v.testHint("curl http://localhost:6543/"), "");
});
test("input baselines do not turn their own correction or unrelated decisions into new disputes", () => {
  const v = new Verification("评审两个版本的兼容性");
  const claim = "旧版本的响应为空";
  v.read("draft.md", claim);
  assert.match(v.testHint(claim, "lead"), /provided baseline/);
  v.changed("report.md", "更正：" + claim + " 的说法有误");
  assert.equal(v.testHint(claim, "lead", true), "");
  assert.doesNotMatch(v.advice("lead"), /candidate|baseline/);
  assert.match(v.testHint(claim, "reviewer"), /independent evidence/);
  assert.equal(new Verification("根据材料写放行决策").testHint(claim), "");
});
test("a warning for the author is not repeated on read-back and close but reaches a distinct reviewer", () => {
  const v = new Verification("上线准入条件");
  const text = "本月不发布。";
  v.read("rule", "验收要求为完成核验。");
  v.changed("doc.md", text);
  assert.match(v.outputHint("writer", text), /fixed period/);
  v.read("doc.md", text);
  assert.equal(v.reconcile("doc.md", "writer"), "");
  assert.doesNotMatch(v.advice("writer"), /fixed period/);
  const next = v.reconcile("doc.md", "lead");
  assert.match(next, /fixed period/);
  assert.doesNotMatch(next, /signature/);
});
