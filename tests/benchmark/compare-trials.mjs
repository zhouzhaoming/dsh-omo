// Aggregate completed, independently graded sessions. No network or model calls.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { reportPage } from "./report-page.mjs";
const base = new URL("../../review/", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, base), "utf8"));
const runs = ["benchmark-0.3.0", "benchmark"].map((folder) => {
  const data = read(folder + "/results.json"),
    usage = read(folder + "/usage.json");
  const pairs = ["routes", "ledger", "csv"].map((id) => {
    const [off, ulw] = ["OFF", "ULW"].map((mode) => {
      const found = data.runs.filter((r) => r.id === id && r.mode === mode);
      assert.equal(found.length, 1);
      const r = found[0];
      assert.equal(r.sessions.length, 1);
      assert.equal(r.childCount, 0);
      const u = usage[r.sessions[0].id];
      assert.equal(u.tokens, r.tokens);
      assert.equal(u.calls, r.calls);
      assert.equal(
        u.tokens,
        u.cacheReads + u.cacheWrites + u.inputs + u.outputs,
      );
      assert.equal(r.quality.passed, 12);
      assert.equal(r.quality.total, 12);
      assert.equal(r.missingUsage, 0);
      return { ...r, ...u, net: u.tokens - u.cacheReads };
    });
    assert.equal(off.startedWith, ulw.startedWith);
    return { name: off.name, off, ulw };
  });
  const total = (mode) =>
    Object.fromEntries(
      [
        "tokens",
        "calls",
        "inputs",
        "outputs",
        "seconds",
        "cacheReads",
        "net",
      ].map((k) => [k, pairs.reduce((a, p) => a + p[mode][k], 0)]),
    );
  return { folder, data, pairs, off: total("off"), ulw: total("ulw") };
});
const [latest, first] = runs;
assert.equal(latest.data.dsh, first.data.dsh);
assert.deepEqual(latest.data.identity, first.data.identity);
assert.deepEqual(
  latest.pairs.map((p) => p.off.startedWith),
  first.pairs.map((p) => p.off.startedWith),
);
const n = (x) => x.toLocaleString("en-US");
const pct = (x) => (x >= 0 ? "+" : "") + (x * 100).toFixed(2) + "%";
const row = (name, a, b) =>
  "| " +
  [
    name,
    n(a.tokens),
    n(b.tokens),
    pct(b.tokens / a.tokens - 1),
    a.seconds.toFixed(2),
    b.seconds.toFixed(2),
    pct(b.seconds / a.seconds - 1),
  ].join(" | ") +
  " |";
const table = [
  "| 测试 | 关闭 Token | ULW Token | 增幅 | 关闭秒 | ULW 秒 | 增幅 |",
  "|---|---:|---:|---:|---:|---:|---:|",
];
const { off, ulw } = latest;
const share = (ulw.cacheReads - off.cacheReads) / (ulw.tokens - off.tokens);
const lines = [
  "# 开启 ULW 的时间和 Token 成本",
  "",
  "[按版本和指标对照两轮用量](EFFICIENCY.html)",
  "",
  "两轮共 12 次真实运行。每个版本的两种模式都通过 36/36 项独立检查。六次成对比较里，关闭 OMO 均更快，消耗的总 Token 也更少。对这三类有明确验收条件的独立实现任务，优先选择关闭 OMO。",
  "",
  "## 最近一次真实模型测试（0.3.0）",
  "",
  ...table,
  ...latest.pairs.map((p) => row(p.name, p.off, p.ulw)),
  row("**合计**", off, ulw),
  "",
  "ULW 多用 " +
    n(ulw.tokens - off.tokens) +
    " Token，多花 " +
    (ulw.seconds - off.seconds).toFixed(2) +
    " 秒。模型响应从 " +
    off.calls +
    " 次增加至 " +
    ulw.calls +
    " 次。总 Token 差额中，缓存读取占 " +
    (share * 100).toFixed(2) +
    "%。扣除缓存读取后，两组分别为 " +
    n(off.net) +
    " 和 " +
    n(ulw.net) +
    " Token，ULW 增幅 " +
    pct(ulw.net / off.net - 1) +
    "。这些数量不能直接换算为费用。",
  "",
  "## 两轮结果的可比范围",
  "",
  ...table,
  ...runs.map((x) => row(x.data.plugin + " 合计", x.off, x.ulw)),
  "",
  "两轮均采用 DSH " +
    latest.data.dsh +
    "、" +
    latest.data.identity.model +
    " 和 " +
    latest.data.identity.reasoningEffort +
    " 推理等级。每项的起始文件摘要相同。每项每模式在每个版本各运行一次。关闭模式本身也有明显波动，无法把两轮间的变化归因于版本更新。",
  "",
  "这些任务均没有实际启动子代理。结果不能用于推断团队并行效率。0.6.1 的三类新任务和强制委派结果另见[多模型效率对照](ULW_COMPARISON.md)。",
  "",
  "可查看 [0.3.0 任务、提交和用量](benchmark-0.3.0/COMPARISON.md)、[0.1.0 历史对照](benchmark/COMPARISON.md) 和 [原生功能验收](NATIVE_VERIFICATION.md)。运行 `node tests/benchmark/compare-trials.mjs` 可离线复核并更新本页。",
  "",
];
writeFileSync(new URL("EFFICIENCY.md", base), lines.join("\n"));
writeFileSync(new URL("EFFICIENCY.html", base), reportPage(runs));
console.log(
  "12 native runs compared, with matching initial files, models and measured usage",
);
