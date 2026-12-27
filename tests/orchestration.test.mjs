import { test } from "node:test";
import assert from "node:assert/strict";
import { posix } from "node:path";
import { Assignments } from "../src/host/assignments.ts";
import { RequestLimits } from "../src/host/request-limits.ts";
import {
  deliveryIntent,
  initialAdvice,
  Delivery,
  testCommand,
  networkAccess,
  tinyCollection,
  markdownIssues,
} from "../src/host/delivery.ts";
import { ulwDirective } from "../src/host/ulw.ts";

const all = { writing: true, explore: true, librarian: true };
const doc =
  "读取当前目录的三份 Markdown 文档，合并去重为 V2 版，保存到同目录的 V2.md。不要联网。";
const mixed = "结合本地项目代码和官方文档，调研并生成技术报告。";
const worker = (id, category = "deep") => ({
  id,
  role: "sisyphus-junior",
  category,
});
const signal = new AbortController().signal;
const fs = {
  async resolve(file, { cwd }) {
    const joined = posix
      .resolve(cwd, file)
      .replace("/alias/", "/src/")
      .replace("/work/outside", "/outside");
    return { targetKey: joined.toLowerCase(), displayPath: joined };
  },
  contains: (a, b) => b.targetKey.startsWith(a.targetKey + "/"),
};
function setup(task = doc) {
  const a = new Assignments(),
    plan = a.begin("main", task);
  const hold = (id, scope = {}, key = id, parent = "main", category = "deep") =>
    a.reserve(
      fs,
      "/work",
      parent,
      worker(id, category),
      key,
      scope,
      signal,
      false,
    );
  const call = (id, name, args) =>
    a.enter(fs, "/work", id, { name, arguments: args, signal });
  const start = (id, runId = id) =>
    a.start({ id, parentSessionId: "main", runId });
  const end = (id, runId = id, reason = "completed") =>
    a.end({
      id,
      parentSessionId: "main",
      runId,
      stopReason: reason,
      lastAssistantMessage: [{ type: "text", text: "done" }],
    });
  return { a, plan, hold, call, start, end };
}
test("sandbox failures stay within a request and workspace, including resumed workers", async () => {
  const { a, plan, hold, start, end } = setup("analyze data");
  await hold("worker");
  start("worker");
  a.current("worker").failedSandboxWorkspaces.add("/work");
  assert.ok(a.current("main").failedSandboxWorkspaces.has("/work"));
  assert.ok(!plan.failedSandboxWorkspaces.has("/elsewhere"));
  assert.ok(!a.begin("other", "another task").failedSandboxWorkspaces.size);
  end("worker");
  assert.equal(a.current("worker"), undefined);
  await hold("next");
  start("next");
  assert.ok(a.current("next").failedSandboxWorkspaces.has("/work"));
  end("next");
  a.begin("main", "new task");
  await hold("worker", {}, "follow-up");
  start("worker", "resumed");
  assert.equal(a.current("worker").failedSandboxWorkspaces.size, 0);
});
test("local document hand-off happens once before bulk reads, independent of model IDs", () => {
  const request = new Delivery(doc);
  assert.ok(request.intent.offlineOnly);
  assert.match(
    initialAdvice(request.intent, all),
    /before reading source bodies/,
  );
  assert.equal(initialAdvice(request.intent, { ...all, writing: false }), "");
  assert.ok(request.claimDirect());
  assert.equal(request.claimDirect(), false);
  assert.equal(request.advice(true, true), "");
  assert.ok(
    deliveryIntent(
      "读取D:\\ProgramSrc\\temp\\20261224-微服务检索目录的文档，总结整理为V2版md放到改目录",
    ).direct,
  );
});
test("no predispatch for negation, questions, mixed sources, large selection, code, quoted examples or followups", () => {
  for (const task of [
    "请不要委派，" + doc,
    "@writer " + doc,
    "如果" + doc + "怎么分配？",
    "给我优化以下提示词：" + doc,
    "只要建议，不要生成文件。" + doc,
    "请先确认后再执行。" + doc,
    "从目录中筛选相关的文档并汇总生成a.md",
    "合并目录的源代码写入总结.md",
    "继续整理目录内的资料生成a.md",
    "不要改文件，只读。" + doc,
    mixed,
    "生成简短的核对报告到 CHECK.md",
    "Merge files into report.md?",
  ])
    assert.equal(deliveryIntent(task).direct, false, task);
  assert.ok(deliveryIntent("不要调用任何子代理，生成 Markdown").solo);
  assert.ok(deliveryIntent("禁用工具、委派及文件操作。只答整数。").solo);
  assert.ok(deliveryIntent("禁用委派，只答整数。").solo);
  assert.ok(deliveryIntent("禁止写文件、联网和使用子智能体").solo);
  assert.equal(deliveryIntent("禁用工具，委派给专家复核").solo, false);
  assert.equal(deliveryIntent("禁用工具、委派记录查询").solo, false);
  assert.match(
    initialAdvice(deliveryIntent(mixed), all),
    /Explore and Librarian/,
  );
  assert.doesNotMatch(
    initialAdvice(deliveryIntent(mixed), { ...all, librarian: false }),
    /Librarian/,
  );
  assert.match(
    initialAdvice(deliveryIntent("从大量文档中筛选相关资料，汇总为报告"), all),
    /narrow the corpus/,
  );
  assert.equal(initialAdvice(deliveryIntent("修改一个错别字"), all), "");
  assert.match(
    initialAdvice(deliveryIntent("重构前后端模块并开发测试"), all),
    /write_scopes/,
  );
});
test("failed admission does not consume an evidence or a pending writer slot", async () => {
  const { plan, hold, a } = setup(mixed);
  const claim = await hold("c", {}, "write", "main", "writing");
  a.abortReservation(claim);
  assert.equal(plan.results.length, 0);
  assert.equal(plan.advice(true), "");
  await hold("d", {}, "write", "main", "writing");
  await assert.rejects(hold("e", {}, "other", "main", "writing"), /Writing/);
});
test("completed work cannot be silently resubmitted until inputs change", async () => {
  const { a, hold, start, end, plan } = setup();
  await hold("one", {}, "compare source");
  start("one");
  end("one");
  await assert.rejects(hold("two", {}, "compare source"), /session_id=one/);
  plan.observe("edit", { file_path: "source.md" }, true);
  const claim = await hold("two", {}, "compare source");
  a.abortReservation(claim);
  a.begin("main", doc);
  assert.ok(await hold("three", {}, "compare source"));
});
test("a run must match its parent and runId; stale or empty settlement never produces valid evidence", async () => {
  const { a, hold, start, end, plan } = setup(mixed);
  await hold("c");
  start("c");
  end("c", "wrong");
  assert.equal(plan.running.size, 1);
  end("c");
  end("c");
  assert.equal(plan.results.length, 1);
  assert.match(plan.advice(true), /category="writing"/);
  assert.equal(plan.advice(true), "");
  const next = a.begin("main", mixed);
  await hold("z");
  start("z");
  const newer = a.begin("main", mixed);
  end("z");
  assert.equal(next.results.length, 1);
  assert.equal(newer.results.length, 0);
  assert.equal(a.last("main").id, "c");
  newer.start("e");
  newer.end(worker("e"), "completed", [{ type: "text", text: "  " }]);
  assert.equal(newer.advice(true), "");
  a.clear("main");
  assert.equal(a.last("main"), undefined);
});
test("parallel assignments detect subtree aliases, shared resources and duplicate prompts before launch", async () => {
  const { hold, call, a } = setup();
  const one = await hold("a", {
    write_scopes: ["src/api"],
    resources: ["port:8080"],
  });
  await hold("b", { write_scopes: ["src/api-tests"] });
  await assert.rejects(
    hold("c", { write_scopes: ["ALIAS/api/x".toLowerCase()] }),
    /冲突/,
  );
  await assert.rejects(hold("d", { resources: ["PORT:8080"] }), /冲突/);
  await assert.rejects(hold("e", {}, " a "), /同一任务/);
  await assert.rejects(
    call("main", "edit", { file_path: "alias/api/index.ts" }),
    /冲突/,
  );
  await assert.rejects(
    call("b", "apply_patch", {
      input: "*** Update File: src/api-tests/t.ts\n*** Move to: src/api/x.ts",
    }),
    /超出/,
  );
  await assert.rejects(call("a", "pwsh", { command: "build" }), /冲突/);
  const done = await call("a", "write", { file_path: "src/api/x.ts" });
  done();
  a.abortReservation(one);
  await hold("c", { write_scopes: ["src/api"] });
  await assert.rejects(
    a.preflight(fs, "/work", "test", signal, [
      { prompt: "a", write_scopes: ["src"] },
      { prompt: "b", write_scopes: ["src/foo"] },
    ]),
    /重叠/,
  );
});
test("unscoped writers claim actual targets until the native end, not just until tool return", async () => {
  const { hold, call, start, end, a } = setup();
  await hold("a");
  start("a");
  await hold("b");
  start("b");
  const release = await call("a", "edit", { file_path: "src/a.ts" });
  release();
  await assert.rejects(call("b", "edit", { file_path: "src/a.ts" }), /冲突/);
  end("a", "old");
  await assert.rejects(call("b", "edit", { file_path: "src/a.ts" }), /冲突/);
  end("a");
  (await call("b", "edit", { file_path: "src/a.ts" }))();
  assert.match(a.restriction("b", "web_fetch", {}), /离线/);
  assert.match(a.restriction("b", "pwsh", {}, true), /离线/);
  assert.ok(networkAccess("mcp__exa__web_search_exa", {}));
  assert.ok(!networkAccess("mcp__lsp__diagnostics", {}));
});
test("length guard closes after two consecutive draft probes and resets on meaningful work", () => {
  const brief = new RequestLimits("还原运行日志，提供并发测试，限 360 字。");
  const draft = "核对证据，标注来源与结论。".repeat(6);
  const probes = [
    {
      command:
        "$s = @'\n" + draft + "\n'@\n$s.Length\n($s -replace '\\s','').Length",
    },
    { command: "$p = '" + draft + "'; $q = '" + draft + "'; ($p+$q).Length" },
  ];
  for (const args of probes) {
    assert.equal(brief.guard("pwsh", args), undefined);
    brief.observe("pwsh", args, true);
  }
  assert.ok(brief.finish);
  assert.match(brief.guard("pwsh", probes[0]), /压缩/);
  assert.match(brief.summary(), /测量 1 次/);
  for (const command of [
    "npm test",
    "(Get-Content report.md -Raw).Length",
    "git status",
    "$s = '" + draft + "'; $s.Length; node verify.mjs",
  ]) {
    assert.equal(brief.guard("pwsh", { command }), undefined);
  }
  brief.observe("read", {}, true);
  assert.ok(!brief.finish);
  const normal = new RequestLimits("查证并计算文本长度");
  const denied = new RequestLimits("只读，限 200 字。");
  for (const args of probes) {
    normal.observe("pwsh", args, true);
    denied.guard("pwsh", args, true);
  }
  assert.ok(!normal.finish && denied.finish);
  assert.equal(new RequestLimits("新消息，限200字").summary(), "");
});

test("native extraction references are limited to one owner, exact file and request", () => {
  const scope = new RequestLimits(
    "离线，核对本地 Word。只读。核验 D:\\docs\\change 1.docx 与 /tmp/review.xlsx。",
  );
  assert.ok(scope.namedDocument("D:\\docs\\change 1.docx"));
  assert.ok(scope.namedDocument("/tmp/review.xlsx"));
  assert.ok(!scope.namedDocument("D:\\docs"));
  assert.ok(!scope.namedDocument("/tmp/other.xlsx"));
  const path = "C:\\temp\\my report.txt";
  scope.recordExtract("a", "Word (txt): " + path + "\n");
  assert.ok(scope.extracted("a", path));
  assert.equal(scope.extracted("a", "C:\\temp"), false);
  assert.equal(scope.extracted("b", path), false);
  assert.equal(new RequestLimits("继续").extracted("a", path), false);
});

test("offline read-only document restrictions reach every owner, including undeclared work", async () => {
  const { a, hold, call } = setup("ulw 核对本地 Word 和 Excel。只读，离线。");
  await assert.rejects(hold("a", { write_scopes: ["draft.py"] }), /只读/);
  const claim = await hold("opaque");
  assert.equal(claim.readOnly, true);
  for (const id of ["main", "opaque"]) {
    assert.ok(a.localFilesOnly(id));
    assert.match(a.restriction(id, "session_search", {}), /离线/);
    assert.match(
      a.restriction(id, "web_fetch", { url: "file:///local.xlsx" }),
      /离线/,
    );
    assert.match(
      a.restriction(id, "write", { file_path: "scratch.py" }),
      /只读/,
    );
    assert.match(
      a.restriction(id, "pwsh", { command: "New-Item scratch.py" }),
      /只读/,
    );
    await assert.rejects(call(id, "write", { file_path: "a.txt" }), /只读/);
    assert.equal(
      a.restriction(id, "document_convert", {
        input: "local.docx",
        format: "txt",
      }),
      undefined,
    );
    assert.equal(
      a.restriction(id, "read", { file_path: "local.txt" }),
      undefined,
    );
  }
  a.abortReservation(claim);
  a.begin("main", "只读核对输入，然后写入结果.md");
  assert.equal(a.localFilesOnly("main"), false);
  assert.equal(a.inspecting("main"), false);
  a.begin("main", "修改文档，生成工作表");
  assert.equal(a.restriction("main", "write", {}), undefined);
  assert.equal(a.inspecting("main"), false);
});

test("concurrent writers share a single integration check and keep separate edit paths", async () => {
  const { a, hold, call, start, end } = setup("并发修改两个代码模块");
  await hold("one", { write_scopes: ["a.ts"] });
  await hold("two", { write_scopes: ["b.ts"] });
  start("one");
  start("two");
  assert.match(a.restriction("two", "pwsh", {}), /统一验收/);
  assert.equal(a.restriction("one", "edit", { file_path: "a.ts" }), undefined);
  await assert.rejects(
    call("one", "edit", { file_path: "b.ts" }),
    /write_scopes/,
  );
  await assert.rejects(
    call("main", "pwsh", { command: "node verify.mjs" }),
    /冲突/,
  );
  end("one");
  end("two");
  const release = await call("main", "pwsh", { command: "node verify.mjs" });
  release?.();
});

test("delivered local results guide only one follow-up and do not force a second fetch", () => {
  const d = new Delivery(
    "用本地 package.json 和锁文件确认版本，再查 npm 官方元数据。只读。",
  );
  assert.equal(d.intent.mixed, true);
  assert.match(initialAdvice(d.intent, all), /Explore and Librarian/);
  d.start("a", "explore");
  assert.equal(d.routing(all), "");
  d.end({ id: "a", role: "explore" }, "completed", "package.json 1.0");
  assert.match(d.routing(all), /subagent_type="librarian"/);
  assert.equal(d.routing(all), "");
  d.start("b", "librarian");
  d.end({ id: "b", role: "librarian" }, "completed", "official version");
  assert.match(d.routing(all), /Reuse an exact/);
  assert.equal(d.routing(all), "");
  assert.equal(new Delivery("只查 npm 官方元数据").intent.mixed, false);
  assert.equal(
    new Delivery("只查 npm 官方元数据。无需查看本地项目或写文件。").intent
      .mixed,
    false,
  );
  assert.ok(
    new Delivery("核对本地项目版本，禁止向外上传本地文件，再查官方元数据。")
      .intent.mixed,
  );
  assert.ok(
    new Delivery("禁止改验收脚本、联网、安装依赖或提交。").intent.offlineOnly,
  );
  assert.ok(
    !new Delivery("禁止改验收脚本。允许联网查文档。").intent.offlineOnly,
  );
});

test("checking links in an offline file is local, while fetches remain network actions", () => {
  const url = "https://example.org/a";
  const match = "$text -match [regex]::Escape('" + url + "' + $row.Id)";
  assert.equal(networkAccess("pwsh", { command: match }), false);
  for (const command of [
    match + "; irm $url",
    match + "; wget $url",
    "curl " + url,
    "iwr $url",
    "$url='" + url + "'",
    "$x -match " + url,
  ])
    assert.equal(networkAccess("pwsh", { command }), true, command);
  assert.ok(networkAccess("web_fetch", { url }));
});

test("write claims reject scope escapes, explicit empty scopes and read-only violations", async () => {
  const { hold, a } = setup();
  for (const file of [
    "../other",
    "/work/src",
    "C:\\outside",
    "src/**",
    "outside/actual",
  ])
    await assert.rejects(hold("x", { write_scopes: [file] }));
  await hold("y", { write_scopes: [] });
  assert.match(a.restriction("y", "write", {}), /只读/);
  assert.equal(a.restriction("y", "read", {}), undefined);
  await assert.rejects(
    a.reserve(
      fs,
      "/work",
      "main",
      { id: "e", role: "explore" },
      "search",
      { write_scopes: ["src"] },
      signal,
      true,
    ),
    /只读/,
  );
});
test("a check on a prior revision or failed test requires review only once", () => {
  assert.ok(testCommand("pwsh", "node test.mjs"));
  for (const state of ["failed", "stale", "passed"]) {
    const req = new Delivery("修复项目代码并运行测试");
    req.observe("edit", { file_path: "a" }, true);
    const rev = req.version;
    if (state === "stale")
      req.observe("apply_patch", { input: "*** Update File: b" }, true);
    req.observe("pwsh", {}, state !== "failed", rev);
    assert.equal(!!req.advice(true, true), state !== "passed");
    assert.equal(req.advice(true, true), "");
  }
});
test("existing drafts are not delegated again; readback and a follow-up only need prior owner", () => {
  const w = new Delivery(doc);
  w.observe("write", { file_path: "V2.md" }, true);
  assert.equal(w.advice(true), "");
  w.observe("read", { file_path: "V2.md" }, true);
  assert.equal(w.advice(true, true), "");
  assert.match(w.receipt(), /read back/);
  assert.match(
    initialAdvice(deliveryIntent("继续修订上一版"), all, worker("known")),
    /session_id=known/,
  );
});
test("short limits only stay local when the current Markdown set is known to be small", async () => {
  let size = 1024;
  const metadata = {
    ...fs,
    async listDir() {
      return ["a.md", "b.md", "c.md"].map((name) => ({
        name,
        type: "file",
        size,
        target: { targetKey: "/work/" + name },
      }));
    },
  };
  const task = doc + "限 400 字。";
  assert.equal(await tinyCollection(task, metadata, "/work", signal), true);
  size = 2048;
  assert.equal(await tinyCollection(task, metadata, "/work", signal), false);
  assert.equal(await tinyCollection(doc, metadata, "/work", signal), false);
  const request = new Delivery(task);
  request.keepLocal();
  assert.ok(request.suppressReminders);
  assert.ok(!request.claimDirect());
  assert.equal(request.advice(true, true), "");
});
test("read-back is distinct from verified content; flag malformed Markdown and stale events", async () => {
  const { a, plan, hold, start, end, call } = setup();
  assert.ok(plan.claimDirect());
  await hold("w", {}, "merge", "main", "writing");
  start("w");
  assert.equal(start("w", "fake"), false);
  assert.match(
    a.restriction("w", "pwsh", { command: "Get-Content README.md" }),
    /新建/,
  );
  await assert.rejects(
    call("w", "write", { file_path: "script.js" }),
    /Markdown/,
  );
  plan.observe("write", { file_path: "V2.md", content: "~~~ts\nx()" }, true);
  plan.observe("read", { file_path: "V2.md" }, true);
  assert.match(plan.receipt(), /unclosed code fence/);
  assert.deepEqual(markdownIssues("~~~ts\n~~~\n"), []);
  assert.deepEqual(markdownIssues(""), ["empty file"]);
  end("w");
  assert.equal(a.automatic("w"), false);
});
test("no silent dispatch for output format changes, requests for approval or non-execution", () => {
  for (const task of [
    "把三份 .md 合并保存为 pdf",
    "先把当前目录三份文稿合并生成 v2.md 的方案给我，等我确认",
    "不能直接生成 v2.md，请先合并目录内容供讨论",
    "请勿自动写入。" + doc,
    "‘" + doc + "’",
  ])
    assert.ok(!deliveryIntent(task).direct, task);
  assert.ok(networkAccess("pwsh", { command: "Invoke-RestMethod $url" }));
  assert.ok(!testCommand("pwsh", "Write-Output 'npm test'"));
});
test("ULW guidance preserves research, local-only and mixed source boundaries", () => {
  const guide = (text) =>
    ulwDirective({ roles: {}, categories: {} }, text, { limit: 4, running: 0 });
  assert.match(guide("深度调研主流微服务架构并比较优缺点"), /Compare public sources/);
  const docs = guide("分析本地目录中的文档，筛选过时记录，禁止联网");
  assert.match(docs, /missing and outdated evidence/);
  assert.match(docs, /Network access is forbidden/);
  assert.match(guide("核对当前项目源码和官方文档"), /explore.*librarian|librarian.*explore/i);
});
