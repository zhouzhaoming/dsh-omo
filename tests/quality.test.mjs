import assert from "node:assert/strict";
import test from "node:test";
import {
  publicResult,
  quality,
  resultQuality,
  formalText,
} from "../src/host/child-result.ts";
import { runBatch } from "../src/host/batch.ts";
import { Delivery } from "../src/host/delivery.ts";
import { Assignments, externalRender } from "../src/host/assignments.ts";
import { RecentBodies, ReceiptEchoes } from "../src/host/reuse.ts";
import { Efficiency } from "../src/host/efficiency.ts";

const formal = (text) => ({ type: "text", text });
const complete = (text) => ({
  stopReason: "completed",
  output: [formal(text)],
});
const link = (i, text) => ({
  session_id: String(i),
  output: publicResult(complete(text)),
});
const signal = new AbortController().signal;
const role = { id: "child", role: "librarian" };
test("native notification keeps its summary and omits only a matched synchronous reply", () => {
  const echoes = new ReceiptEchoes();
  const summary = formal("Native summary"),
    body = formal("Verified answer");
  echoes.remember("one", [body]);
  const notification = [summary, formal("Its closing message:"), body];
  assert.deepEqual(echoes.settle("two", notification), notification);
  assert.equal(
    echoes.settle("one", [summary, formal("different"), body]).length,
    3,
  );
  assert.deepEqual(echoes.settle("one", notification), [summary]);
  assert.deepEqual(echoes.settle("one", notification), notification);
});
const doc = "调研开源工具，汇总输出 Markdown 报告。";

test("classifies field incidents without rejecting short answers or copying private blocks", () => {
  for (const text of [
    "",
    "  ",
    "所有候选均已取证完毕。汇总结论并发回给 lead：",
    "所有分析完成。汇总结构化报告发送给 lead。",
    "资料分析完成。向 lead 提交最终报告。",
    "I will now send the final report to the lead.",
    "数据已读取完整。两个文件均只读解析，未触碰 alpha/beta/gamma。结果如下并发回主代理：",
    "提取已完成。正在将结果发送给负责人，随后报告。",
    "复核完成，向 lead 回传结果：",
    "已完成校验。现在向主代理汇报：",
  ]) {
    const secret = { type: "reasoning", text: "PRIVATE", metadata: "HIDDEN" };
    const result = publicResult({
      stopReason: "completed",
      output: { content: [secret, formal(text)], hidden: "HIDDEN" },
    });
    assert.doesNotMatch(result, /PRIVATE|reasoning|HIDDEN/);
    assert.equal(resultQuality(JSON.parse(result)), "missing", text);
  }
  for (const answer of [
    "0",
    "v1.0.2",
    "已查 docs，共 0 个匹配",
    "结果如下：\nExample.ts:41",
    "复核完成，向 lead 回传结果：拒绝改址时返回 409。",
    "复核完成，未发现冲突。",
    "数据已读取完整。结果如下并发回主代理：\n仓库 A 已验收 20 件。",
    "提取已完成。第2行缺失，正在将结果发送给负责人，随后报告。",
    "The report is at docs/releases.md",
    "返回 0",
    "已汇总。版本为 1.2。",
  ]) {
    assert.equal(quality("completed", answer), "delivered", answer);
  }
  assert.equal(quality("completed", "部分完成，已查 2 项"), "partial");
  assert.equal(quality("completed", "无法访问内部仓库"), "blocked");
  assert.equal(quality("aborted", "已完成"), "failed");
  const text = "a".repeat(6000) + "\nhttps://example.org/doc#section";
  assert.equal(
    formalText(JSON.parse(publicResult(complete(text))).output),
    text,
  );
});
test("only eligible direct children can receive one correction, including after duplicate events", () => {
  const work = new Delivery(doc);
  const end = (r, reason = "completed", blocks = "") => {
    work.start(r.id);
    work.end(r, reason, blocks);
  };
  end(role);
  assert.deepEqual(work.missing(), [role.id]);
  assert.equal(work.claimRecovery(role.id), true);
  assert.equal(work.claimRecovery(role.id), false);
  end(role);
  assert.deepEqual(work.missing(), []);
  for (const [i, reason] of [
    "failed",
    "aborted",
    "cancelled",
    "error",
  ].entries())
    end({ ...role, id: "error" + i }, reason);
  end({ ...role, id: "refused" }, "completed", "权限不足");
  end({ id: "w", role: "sisyphus-junior", category: "writing" });
  end({ id: "u", role: "custom" });
  work.start("sent");
  work.deliveredMessage("sent", "docs/a.md:35 -> timeout is 5s");
  work.end({ ...role, id: "sent" }, "completed", "");
  assert.equal(work.results.at(-1).valid, true);
  assert.deepEqual(work.missing(), []);
  assert.equal(
    resultQuality(JSON.parse(publicResult(complete(""), true))),
    "delivered",
  );
});
test("a writing recommendation cannot consume the author's receipt; edited file invalidates only its own checks", () => {
  const w = new Delivery(doc);
  w.start(role.id);
  w.end(role, "completed", "Verified 0.3, docs/release.md");
  assert.match(w.advice(true), /category="writing"/);
  w.start("author");
  for (const path of ["a.md", "b.md"]) {
    w.observe(
      "write",
      { file_path: path, content: "# Header\nBody" },
      true,
      undefined,
      "author",
    );
    w.observe("read", { file_path: path }, true);
  }
  assert.equal(w.advice(true), "");
  w.end(
    { id: "author", role: "sisyphus-junior", category: "writing" },
    "completed",
    "saved a.md and b.md",
  );
  assert.match(w.advice(true), /read back/);
  assert.equal(w.advice(true, true), "");
  w.observe(
    "edit",
    { file_path: "a.md" },
    true,
    undefined,
    "author",
    "~~~js\n",
  );
  w.observe("read", { file_path: "a.md", limit: 1 }, true);
  const receipt = w.advice(true);
  assert.match(receipt, /"a.md".*?"readBack":false/);
  assert.match(receipt, /"b.md".*?"readBack":true/);
  assert.match(receipt, /unclosed code fence/);
  assert.equal(w.advice(true, true), "");
});
test("one passing command cannot mask another failing check on the same revision", () => {
  const w = new Delivery("修复后端代码");
  w.observe("edit", { file_path: "src/example.ts" }, true);
  w.observe("pwsh", { command: "npm test" }, false, w.version);
  w.observe("pwsh", { command: "npm run check" }, true, w.version);
  assert.match(w.advice(true, true), /successful check/);
});
test("dependency workers receive only the requested formal evidence and need not wait for unrelated jobs", async () => {
  const gate = Promise.withResolvers();
  const dependent = Promise.withResolvers();
  const run = runBatch(
    [undefined, undefined, [0]],
    signal,
    async (index, data) => {
      if (index === 1) await gate.promise;
      if (index === 2) dependent.resolve(data);
      return link(index, index === 0 ? "file.md#verified" : "other scope");
    },
  );
  const evidence = await dependent.promise;
  assert.match(evidence, /file.md#verified/);
  assert.doesNotMatch(evidence, /other scope/);
  gate.resolve();
  assert.ok((await run).every((x) => x.status === "fulfilled"));
});
test("reject cyclic and forward dependencies before creating children; never forward incomplete evidence", async () => {
  for (const edges of [
    [[], [1]],
    [[], [-1]],
    [[], [], [3]],
  ])
    await assert.rejects(
      runBatch(edges, signal, () => assert.fail("must not spawn")),
      /after/,
    );
  const chain = await runBatch([[], [0]], signal, async (i, evidence) => {
    if (i) assert.match(evidence, /verified/);
    return link(i, "verified");
  });
  assert.ok(chain.every((r) => r.status === "fulfilled"));
  for (const text of ["部分完成", "权限不足", ""]) {
    const calls = [];
    const outcomes = await runBatch(
      [[], [0]],
      signal,
      async (i) => {
        calls.push(i);
        return link(i, text);
      },
      false,
    );
    assert.deepEqual(calls, [0]);
    assert.equal(outcomes[1].status, "rejected");
  }
});
test("known online renderer requires explicit consent, reading its source and unrelated offline tools remain available", () => {
  const cmd =
    "python 'C:\\skills\\md-to-docx\\convert.py' 'input.md' 'out.docx'";
  assert.ok(externalRender(cmd));
  assert.ok(externalRender("python3 /home/user/md-to-docx/convert.py file.md"));
  assert.ok(externalRender("curl https://mermaid.ink/img/encoded"));
  assert.ok(!externalRender("Get-Content C:\\skills\\md-to-docx\\convert.py"));
  assert.ok(!externalRender("mmdc -i input.mmd -o out.svg"));
  const a = new Assignments();
  a.begin("main", "请输出 Word");
  assert.match(a.restriction("main", "pwsh", { command: cmd }), /外部服务/);
  a.begin("main", "允许使用 mermaid.ink 渲染图表");
  assert.equal(a.restriction("main", "pwsh", { command: cmd }), undefined);
  a.begin("main", "不要联网\n允许使用 mermaid.ink 渲染图表");
  assert.ok(a.restriction("main", "pwsh", { command: cmd }));
  a.clear("main");
  assert.equal(a.restriction("main", "pwsh", { command: cmd }), undefined);
});
test("usage telemetry ignores replayed assistant events and emits no paths", () => {
  const stats = new Efficiency();
  const data = { inputTokens: 5, outputTokens: 7, cacheReadTokens: 200 };
  for (const id of ["p", "c"])
    for (let i = 0; i < 2; i++) stats.message(id, 15, id === "p", data);
  for (let i = 0; i < 2; i++)
    stats.tool("read", { file_path: "private.md" }, true);
  stats.invalidate("private.md");
  stats.tool("read", { file_path: "private.md" }, true);
  assert.equal(
    stats.summary().match(/输入 5，输出 7，缓存读取 200/g)?.length,
    2,
  );
  assert.match(stats.summary(), /复读 1 次/);
  assert.doesNotMatch(stats.summary(), /private/);
});
test("same-agent repetition requires identical content, a recent scope and an unchanged context", () => {
  const cache = new RecentBodies(),
    args = { name: "office" },
    body = "x".repeat(2500);
  assert.equal(cache.repeat("skill", args, body), false);
  assert.equal(cache.repeat("skill", args, body), true);
  assert.equal(cache.repeat("skill", args, body), false);
  assert.equal(cache.repeat("skill", args, body + "!"), false);
  cache.clear();
  assert.equal(cache.repeat("skill", args, body + "!"), false);
  for (const name of ["web_fetch", "read"]) {
    assert.equal(cache.repeat(name, { offset: 0 }, body), false);
    assert.equal(cache.repeat(name, { offset: 1 }, body), false);
    assert.equal(cache.repeat(name, { offset: 1 }, body), true);
    cache.repeat("edit", {}, "");
    assert.equal(cache.repeat(name, { offset: 0 }, body), false);
  }
});
test("empty body following permission denial is blocked and cannot get a recovery slot", () => {
  const request = new Delivery(doc);
  request.start(role.id);
  request.deny(role.id);
  request.end(role, "completed", []);
  assert.equal(request.results[0].quality, "blocked");
  assert.equal(request.claimRecovery(role.id), false);
  assert.equal(
    resultQuality(JSON.parse(publicResult(complete(""), false, true))),
    "blocked",
  );
});
