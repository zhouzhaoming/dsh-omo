// Verify both workload versions offline. Optionally compare totals to raw DSH
// session events in two temporary profiles. Never connect to a model here.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { gunzipSync, zstdDecompressSync } from "node:zlib";
import { scenarios, grade, sources } from "./scenarios.mjs";
const root = fileURLToPath(new URL("../../review/", import.meta.url));
const read = (p) => readFileSync(join(root, p));
const load = (p) => JSON.parse(read(p));
const sha = (x) => createHash("sha256").update(x).digest("hex");
const sample = JSON.parse(gunzipSync(read("benchmark-0.6.0/source.json.gz")));
assert.equal(Object.keys(sample).length, 42);
const sum = (rows, k) => rows.reduce((a, b) => a + b[k], 0);
const unique = new Set();
function verify(version, baseline) {
  const folder = "benchmark-" + version + (baseline ? "-sol" : "");
  const rawRoot =
    process.env[
      baseline
        ? "OMO_SOL_SESSIONS"
        : version === "0.6.1"
          ? "OMO_NEW_SESSIONS"
          : "OMO_PREVIOUS_SESSIONS"
    ];
  const items = rawRoot
    ? readdirSync(rawRoot, { recursive: true }).filter((p) =>
        p.endsWith("session.v4.jsonl.zstd"),
      )
    : [];
  const report = load(folder + "/results.json"),
    usage = load(folder + "/usage.json");
  const packed = join(root, folder, "dsh-omo-" + version + ".tgz");
  assert.equal(report.archive, sha(readFileSync(packed)));
  assert.equal(
    report.archive,
    sha(read("release/dsh-omo-" + version + ".tgz")),
  );
  for (const [name, expected] of [
    ["host", report.bundle],
    ["upstream", report.upstream],
  ]) {
    const file = execFileSync(
      "tar",
      ["-xOf", packed, "package/dist/" + name + ".js"],
      { windowsHide: true, maxBuffer: 32 * 1024 * 1024 },
    );
    assert.equal(sha(file), expected);
  }
  assert.equal(report.plugin, version);
  assert.equal(report.runs.length, baseline ? 3 : 6);
  assert.deepEqual(
    report.prompts,
    scenarios.map(({ id, prompt }) => ({ id, prompt })),
  );
  if (baseline) {
    assert.equal(report.identity.model, "gpt-6.2-sol-reverse");
    assert.equal(report.identity.provider, "rt-openai");
    assert.equal(report.identity.reasoningEffort, undefined);
    assert.deepEqual(report.childIdentity, baseline.report.childIdentity);
    assert.equal(report.archive, baseline.report.archive);
  } else {
    assert.equal(report.identity.model, "deepseek-v4-flash");
    assert.equal(report.identity.reasoningEffort, "high");
  }
  assert.equal(report.childIdentity.model, "GLM-5.3-Flash");
  assert.equal(report.childIdentity.reasoningEffort, "low");
  const gaps = {};
  for (const run of report.runs) {
    const enabled = run.mode === "ULW";
    const sessions = run.sessions;
    const main = sessions.find((r) => !r.parent);
    const children = sessions.filter((r) => r.parent);
    assert.equal(sessions.length, children.length + 1);
    assert.equal(
      run.startedWith,
      sha(JSON.stringify(run.id === "local" ? sample : {})),
    );
    assert.ok(run.unchanged && run.seconds > 0 && main);
    assert.equal(run.missingUsage, 0);
    assert.equal(main.omo, enabled);
    assert.equal(main.ulw, enabled);
    assert.equal(main.total, run.mainTokens);
    assert.equal(run.mainTokens, run.stepTokens);
    assert.equal(children.length, run.childCount);
    assert.equal(sum(children, "total"), run.childTokens);
    assert.equal(sum(sessions, "total"), run.tokens);
    for (const key of ["calls", "inputs", "outputs", "attempts"])
      assert.equal(sum(sessions, key), run[key]);
    assert.deepEqual(grade(run.id, run.answer, sample).quality, run.quality);
    const pair =
      run.id === "online" && version === "0.6.1"
        ? ["librarian", "oracle"]
        : ["explore", "oracle"];
    assert.deepEqual(
      children.map((c) => c.specialist).sort(),
      enabled ? pair : [],
    );
    assert.equal(run.sourceCount, run.id === "online" ? 4 : 0);
    if (run.id === "online")
      assert.deepEqual(
        [...new Set(sessions.flatMap((s) => s.sources))].sort(),
        sources.slice().sort(),
      );
    if (run.id === "local")
      assert.ok(main.tools.some((n) => ["read", "grep", "glob"].includes(n)));
    for (const s of sessions) {
      assert.ok(s.completed && s.calls > 0 && s.routes.length > 0);
      assert.ok(!unique.has(s.id));
      unique.add(s.id);
      if (s.parent) {
        assert.equal(s.parent, main.id);
        assert.equal(s.depth, 1);
      }
      for (const route of s.routes)
        assert.deepEqual(
          route,
          s.parent ? report.childIdentity : report.identity,
        );
      const u = usage[s.id];
      for (const key of [
        "calls",
        "inputs",
        "outputs",
        "cacheReads",
        "cacheWrites",
      ])
        assert.equal(u[key], s[key]);
      assert.equal(u.tokens, s.total);
      assert.equal(
        u.tokens,
        u.inputs + u.outputs + u.cacheReads + u.cacheWrites,
      );
      if (rawRoot) {
        const item = items.find((p) => p.split(/[\\/]/).includes(s.id));
        assert.ok(item);
        const [h, ...events] = zstdDecompressSync(
          readFileSync(join(rawRoot, item)),
        )
          .toString()
          .trim()
          .split(/\r?\n/)
          .map(JSON.parse);
        const get = (t) =>
          events.filter((e) => e.type === t).map((e) => e.data);
        assert.equal(h.id, s.id);
        assert.equal(h.parentSession ?? null, s.parent);
        const requests = get("request/header").map((e) => e.header.config);
        assert.equal(requests.length, s.routes.length);
        for (const [i, r] of requests.entries())
          assert.deepEqual(
            {
              provider: r.provider,
              model: r.model,
              ...(r.reasoningEffort
                ? { reasoningEffort: r.reasoningEffort }
                : {}),
            },
            s.routes[i],
          );
        const responses = get("assistant/message").map((e) => e.usage);
        assert.equal(responses.length, s.calls);
        assert.ok(responses.every(Boolean));
        for (const [a, b] of [
          ["inputs", "inputTokens"],
          ["outputs", "outputTokens"],
          ["cacheReads", "cacheReadTokens"],
          ["cacheWrites", "cacheWriteTokens"],
          ["tokens", "totalTokens"],
        ])
          assert.equal(
            responses.reduce((total, r) => total + (r[b] ?? 0), 0),
            u[a],
          );
        if (!s.parent) {
          const answer = get("assistant/message")
            .at(-1)
            .message.content.filter((p) => p.type === "text")
            .map((p) => p.text)
            .join("\n");
          assert.deepEqual(grade(run.id, answer, sample).answer, run.answer);
          const first = get("user/message").find(
            (m) => m.source?.kind === "user",
          );
          const contents = first.content.map((p) => p.text).join("\n");
          assert.equal(
            contents,
            (enabled ? "ulw " : "") +
              scenarios.find((t) => t.id === run.id).prompt,
          );
        } else {
          assert.ok(
            JSON.stringify(get("user/message")).includes(
              "ULW read-only assignment: " + s.specialist,
            ),
          );
        }
        const gapsForSession = events
          .slice(1)
          .map((e, i) => ({ until: e.type, gapMs: e.time - events[i].time }))
          .filter((g) => g.gapMs > 5000);
        gaps[s.id] = {
          start: h.createdAt,
          end: events.at(-1).time,
          gaps: gapsForSession,
        };
      }
    }
    run.cacheReads = sum(sessions, "cacheReads");
    run.cacheWrites = sum(sessions, "cacheWrites");
    run.net = run.tokens - run.cacheReads;
    run.passed = run.quality.passed;
    run.total = run.quality.total;
  }
  assert.equal(
    Object.keys(usage).length,
    report.runs.flatMap((r) => r.sessions).length,
  );
  if (rawRoot)
    writeFileSync(
      join(root, folder, "timings.json"),
      JSON.stringify(gaps, null, 2) + "\n",
    );
  const timings = load(folder + "/timings.json");
  assert.deepEqual(Object.keys(timings).sort(), Object.keys(usage).sort());
  for (const run of report.runs) {
    const children = run.sessions
      .filter((s) => s.parent)
      .map((s) => timings[s.id]);
    if (children.length)
      assert.ok(
        Math.max(...children.map((c) => c.start)) <
          Math.min(...children.map((c) => c.end)),
      );
  }
  const pairs = scenarios.map((t) => {
    const sorted = ["OFF", "ULW"].map((mode) =>
      baseline && mode === "OFF"
        ? baseline.pairs.find((p) => p.id === t.id).off
        : report.runs.find((r) => r.id === t.id && r.mode === mode),
    );
    assert.ok(sorted.every(Boolean));
    return { ...t, off: sorted[0], ulw: sorted[1] };
  });
  const aggregate = (mode) =>
    Object.fromEntries(
      [
        "childCount",
        "calls",
        "tokens",
        "mainTokens",
        "childTokens",
        "net",
        "seconds",
        "cacheReads",
        "cacheWrites",
        "inputs",
        "outputs",
        "total",
        "passed",
      ].map((k) => [
        k,
        sum(
          pairs.map((p) => p[mode]),
          k,
        ),
      ]),
    );
  return {
    pairs,
    off: aggregate("off"),
    ulw: aggregate("ulw"),
    version,
    folder,
    report,
    timings,
  };
}
const prior = verify("0.6.0");
const now = verify("0.6.1");
const sol = verify("0.6.1", now);
assert.equal(unique.size, 33);
for (const { version, off, ulw } of [prior, now, sol])
  console.log(version, JSON.stringify({ off, ulw }));

// Presentation is derived only from verified native receipts.
const format = (n) => n.toLocaleString("en-US");
const seconds = (n) => n.toFixed(2);
const pct = (n, d) =>
  (n >= d ? "+" : "") + ((n / d - 1) * 100).toFixed(2) + "%";
const factor = (n, d) => (n / d).toFixed(2) + " 倍";
const score = (r) => r.passed + "/" + r.total;
const quality = (r) => score(r.quality);
const { off, ulw, pairs } = sol;
const variants = [
  ["关闭 OMO", off],
  ["ULW · GPT + GLM", ulw],
  ["ULW · DeepSeek + GLM", now.ulw],
];
const allRows = pairs.flatMap((p, i) =>
  [p.off, p.ulw, now.pairs[i].ulw].map((r, k) => ({
    t: p.name,
    k,
    r,
    label: variants[k][0],
  })),
);
const ident = (x) =>
  x.provider +
  "/" +
  x.model +
  (x.reasoningEffort ? " · " + x.reasoningEffort : " · 原生默认");
const roleText = (r) =>
  r.sessions
    .filter((x) => x.parent)
    .map((x) => x.specialist)
    .sort()
    .join(" + ") || "—";
const noncache = pct(ulw.net, off.net);
const summary =
  "在相同三项任务下，GPT 主代理加 GLM 子代理用了 " +
  format(ulw.tokens) +
  " tokens、" +
  seconds(ulw.seconds) +
  " 秒。关闭 OMO 的 DeepSeek Flash 用了 " +
  format(off.tokens) +
  " tokens、" +
  seconds(off.seconds) +
  " 秒。两组分别通过 " +
  score(ulw) +
  " 和 " +
  score(off) +
  " 项。";
const delta =
  "开启组的总用量为关闭组的 " +
  factor(ulw.tokens, off.tokens) +
  "（" +
  pct(ulw.tokens, off.tokens) +
  "），用时为 " +
  factor(ulw.seconds, off.seconds) +
  "（" +
  pct(ulw.seconds, off.seconds) +
  "）。扣除缓存读取后，用量变化为 " +
  noncache +
  "。";
const interpretation =
  "两组同时改变了主模型和委派方式。额外保留 DeepSeek 主代理搭配同样 GLM 子代理的对照，便于判断差异。每组每题一次，不能据此推断长期平均速度或账单金额。";
const method = [
  "主对照均使用本机 Windows 11 的 DSH " +
    sol.report.dsh +
    "、同一份 dsh-omo 0.6.1 包与独立会话。关闭组使用 " +
    ident(now.report.identity) +
    "。开启组使用 " +
    ident(sol.report.identity) +
    "。两个开启组的子代理均使用 " +
    ident(sol.report.childIdentity) +
    "。模型名是 DSH 的配置标识。没有独立核实上游服务的实际后端。",
  "三组使用同一题面。开启组只额外加 ulw 前缀。GPT 组在同主模型测试之后单独运行，复用同版本的关闭组。两组 ULW 每题都有两个不同的直属子会话，日志显示执行时间相互重叠。两个结果返回后主代理才发起首次模型请求。",
  "Token 取 DSH 每次 assistant/message 的 usage.totalTokens，含输入、输出、缓存读取和写入，逐个主子会话加总。主代理计数另与 CLI step_end 交叉核对。时间从启动 DSH 命令至进程退出，包含原生工具等待与重试，不将并行子代理的时间重复相加。",
  "在线题核对原生 web_fetch 成功返回的四个指定 npm 版本及 20 个字段。本地题在同一份 42 文件快照中逐项检查 12 处文件和行号。排班题穷举全部 720 种排列，核对最优、次优、可行方案数等 10 个字段。只评分最终答复，不给推理篇幅或额外检索加分。",
  "模型耗时受网络和本机负载影响。部分模型调用与本机回归或其他对照运行重叠。0.6.0 试跑观察到在线角色误判，以及通用题工具与重试事件间的异常长间隔，原始数据单独列出，未混入主结果。",
];
const online = allRows.filter((x) => x.r.id === "online");
const counts = online.map((x) =>
  x.r.sessions.reduce(
    (n, s) => n + s.tools.filter((t) => t === "web_fetch").length,
    0,
  ),
);
const insight = [
  "在线题中，关闭组、GPT 开启组、DeepSeek 开启组分别发出 " +
    counts.join("、") +
    " 次 web_fetch。三组覆盖相同的四个来源，重复查询增加了调用和上下文。",
  "GPT 开启组共 " +
    ulw.calls +
    " 次模型响应，关闭组 " +
    off.calls +
    " 次。GPT 组的子代理用量为 " +
    format(ulw.childTokens) +
    " tokens，占组内总量 " +
    ((100 * ulw.childTokens) / ulw.tokens).toFixed(2) +
    "%。",
  "保持 ULW 和子模型配置一致时，GPT 组与 DeepSeek 主代理组相比，总用量 " +
    pct(ulw.tokens, now.ulw.tokens) +
    "，总耗时 " +
    pct(ulw.seconds, now.ulw.seconds) +
    "。两次独立运行的子代理也会走不同路径，不能将全部差异归于主模型。",
];
const table = (headers, rows) =>
  [
    "| " + headers.join(" | ") + " |",
    "|" + headers.map(() => "---").join("|") + "|",
    ...rows.map((row) => "| " + row.join(" | ") + " |"),
  ].join("\n");
const mainHeaders = [
  "模式",
  "得分",
  "主代理 Token",
  "子代理 Token",
  "总 Token",
  "扣除缓存读",
  "用时（秒）",
];
const mainRows = variants.map(([n, r]) => [
  n,
  score(r),
  format(r.mainTokens),
  format(r.childTokens),
  format(r.tokens),
  format(r.net),
  seconds(r.seconds),
]);
const details = allRows.map(({ t, label, r }) => [
  t,
  label,
  quality(r),
  format(r.mainTokens),
  format(r.childTokens),
  format(r.tokens),
  seconds(r.seconds),
  r.calls,
  roleText(r),
]);
const header = [
  "任务",
  "模式",
  "得分",
  "主代理",
  "子代理",
  "总 Token",
  "秒",
  "响应数",
  "原生子代理",
];
const historical =
  "0.6.0 试跑的 ULW 排班耗时 2,764.96 秒，其中工具结果前间隔 1,754.694 秒，重试开始前间隔 894.533 秒。无法由事件间隔确定具体原因。该轮在线检索使用了 Explore 和 Oracle。修正“离线镜像”误判后，0.6.1 在线检索使用 Librarian 和 Oracle。";
const links = [
  ["GPT 开启组", "benchmark-0.6.1-sol"],
  ["DeepSeek 两组", "benchmark-0.6.1"],
  ["0.6.0 试跑", "benchmark-0.6.0"],
];
const md = [
  "# OMO ULW 和关闭模式效率对照",
  "",
  summary,
  "",
  delta,
  "",
  interpretation,
  "",
  "## 三组汇总",
  "",
  table(mainHeaders, mainRows),
  "",
  "## 同题比较",
  "",
  table(header, details),
  "",
  "## 如何解读",
  "",
  ...insight.map((x) => "- " + x),
  "",
  "## Token 分项",
  "",
  table(
    ["任务", "模式", "输入", "输出", "缓存读", "缓存写", "子代理数"],
    allRows.map(({ t, label, r }) => [
      t,
      label,
      ...[r.inputs, r.outputs, r.cacheReads, r.cacheWrites, r.childCount].map(
        format,
      ),
    ]),
  ),
  "",
  "## 复核方法",
  "",
  ...method.map((x) => "- " + x),
  "",
  "## 数据与题面",
  "",
  ...links.map(
    ([label, dir]) =>
      "- " +
      label +
      " 的 [任务与结果](" +
      dir +
      "/results.json)、[逐会话用量](" +
      dir +
      "/usage.json) 和 [时间记录](" +
      dir +
      "/timings.json)。",
  ),
  "- [固定源码样本](benchmark-0.6.0/source.json.gz) · [题面与评分](../tests/benchmark/scenarios.mjs) · [测试脚本](../tests/benchmark/run.mjs) · [离线复核](../tests/benchmark/verify-mixed.mjs)",
  "- 在线题来自 npm 公共登记信息，" +
    sources
      .map((s) => "[" + s.split("/").slice(-2).join("@") + "](" + s + ")")
      .join("、") +
    "。",
  "",
  historical,
  "",
  "运行 `node tests/benchmark/verify-mixed.mjs` 可以复核本页。无需外部网络或模型。",
  "",
].join("\n");
writeFileSync(join(root, "ULW_COMPARISON.md"), md);

// Offline self-contained report. Data and HTML are generated from the same rows.
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const htable = (headers, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  headers.map((h) => "<th>" + escape(h) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (r) =>
        "<tr>" + r.map((v) => "<td>" + escape(v) + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const graphs = [
  ["tokens", "总 Token"],
  ["seconds", "用时（秒）"],
  ["net", "扣除缓存读"],
  ["calls", "响应次数"],
]
  .map(([field, name], i) => {
    const groups = pairs.map((p, index) => {
      const records = [p.off, p.ulw, now.pairs[index].ulw];
      const max = Math.max(...records.map((r) => r[field]));
      return (
        '<section class="plot"><h3>' +
        escape(p.name) +
        "</h3>" +
        records
          .map(
            (r, j) =>
              '<div class="row"><span>' +
              ["关闭", "GPT 组", "DeepSeek 组"][j] +
              '</span><div class="track"><div class="bar c' +
              j +
              '" style="width:' +
              ((100 * r[field]) / max).toFixed(3) +
              '%"></div></div><b>' +
              (field === "seconds" ? seconds(r[field]) : format(r[field])) +
              "</b></div>",
          )
          .join("") +
        "</section>"
      );
    });
    return (
      '<div class="graphs g' +
      i +
      '" aria-label="' +
      name +
      '">' +
      groups.join("") +
      "</div>"
    );
  })
  .join("");
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OMO ULW · 模型效率对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:#172c43;font:15px/1.72 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}main{max-width:1180px;margin:0 auto;padding:36px 30px 68px}h1,h2,h3,p{margin:0 0 12px}h1{line-height:1.25;font-size:clamp(26px,4vw,39px);letter-spacing:-1px}h2{font-size:21px;margin:30px 0 12px}h3{font-size:16px;font-weight:650;margin-bottom:17px}header{padding:32px;border-radius:18px;background:#122d48;color:white}header p{max-width:900px;color:#dce9f6}small{display:block;font-size:13px;color:#94dfd5;margin-bottom:12px;font-weight:600}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:15px 0 5px}.card,.plot,details,.scroll,.analysis{border:1px solid #d9e1ec;background:white;border-radius:14px;padding:18px;min-width:0}.card{border-top:4px solid var(--color)}.c0{--color:#537995}.c1{--color:#087f77}.c2{--color:#7c60b9}.card h3{color:var(--color);margin:0 0 8px}.card strong{font-size:27px;line-height:1.3}.card div,.foot{color:#4e6278;font-size:14px}.insight{color:#e5fdfa;font-weight:600}.scroll{overflow-x:auto;padding:0}table{border-collapse:collapse;white-space:nowrap;width:100%;font-size:14px}td,th{border-bottom:1px solid #e4eaf1;text-align:right;padding:11px 14px}th{background:#eaf0f7;font-weight:600}td:first-child,th:first-child,td:nth-child(2),th:nth-child(2){text-align:left}tr:last-child td{border-bottom:none}tbody tr:nth-child(3n+2){color:#00675f;background:#eaf9f6}tr:hover td{background:#eff4fd}.charts{position:relative}.charts input{width:1px;height:1px;position:absolute;opacity:0}.charts label{cursor:pointer;display:inline-block;background:#e4ebf3;color:#40546b;border-radius:8px;padding:6px 13px;margin:0 5px 10px 0;font-weight:600}.charts input:checked+label{background:#153b60;color:white}.charts input:focus-visible+label{outline:3px solid #4688d8}.graphs{display:none;gap:12px;grid-template-columns:repeat(3,1fr)}#m0:checked~.g0,#m1:checked~.g1,#m2:checked~.g2,#m3:checked~.g3{display:grid}.row{display:grid;grid-template-columns:82px 1fr 66px;gap:6px;font-size:13px;align-items:center;margin:10px 0}.row b{text-align:right}.track,.bar{height:11px;border-radius:4px;background:#edf2f7}.bar{background:var(--color)}.analysis{padding:18px 23px}li{margin:6px 0}details{margin:12px 0;padding:12px 20px}summary{cursor:pointer;font-weight:650}details[open] summary{margin-bottom:14px}details p{overflow-wrap:anywhere}a{color:#135a92}ul{padding-left:21px}footer{margin-top:19px}footer a{margin-right:16px}@media(max-width:930px){.graphs{grid-template-columns:1fr}.cards{grid-template-columns:1fr}.card strong{font-size:23px}}@media(max-width:600px){main{padding:14px}header{padding:22px}.card,.plot{padding:15px}table{font-size:13px}.charts label{font-size:13px;padding:5px 8px}}@media print{main{padding:0}header{background:white;color:#122d48}header p,small,.insight{color:inherit}.scroll{overflow:visible}td,th{font-size:10px;padding:4px}.graphs{grid-template-columns:1fr}.plot,.card,tr{break-inside:avoid}*{print-color-adjust:exact}}
</style></head><body><main>
<header><small>DSH · 0.3.0-rc.4　 /　 dsh-omo · 0.6.1　 /　 2026-12-24</small><h1>开启 ULW 后，三项任务用了多少资源？</h1><p>${escape(summary)}</p><p class="insight">${escape(delta)}</p></header>
<div class="cards">${variants.map(([name, r], i) => '<div class="card c' + i + '"><h3>' + name + "</h3><strong>" + format(r.tokens) + "</strong> tokens<div>" + seconds(r.seconds) + " 秒　·　" + score(r) + " 项通过</div><div>" + r.calls + " 次响应　·　" + r.childCount + " 个子会话</div></div>").join("")}</div>
<h2>按任务比较</h2><p class="foot">切换指标查看数值。每题的最长条为该题最高值，条越短表示该项开销越低。</p>
<div class="charts">${["总 Token", "用时（秒）", "扣除缓存读", "响应次数"].map((t, i) => '<input type="radio" name="metric" id="m' + i + '" ' + (!i ? "checked" : "") + '><label for="m' + i + '">' + t + "</label>").join("")}${graphs}</div>
<h2>主代理与子代理用量</h2>${htable(header, details)}
<h2>如何解读</h2><div class="analysis"><p>${escape(interpretation)}</p><ul>${insight.map((x) => "<li>" + escape(x) + "</li>").join("")}</ul></div>
<details open><summary>模型、测试条件与统计口径</summary>${method.map((x) => "<p>" + escape(x) + "</p>").join("")}</details>
<details><summary>原始题面与评分</summary>${pairs.map((p) => "<h3>" + escape(p.name) + "</h3><p>" + escape(p.prompt) + "</p>").join("")}</details>
<details><summary>数据来源与异常记录</summary><p>${escape(historical)}</p>${links.map(([label, dir]) => "<p>" + label + '　<a href="' + dir + '/results.json">任务结果</a>　<a href="' + dir + '/usage.json">会话用量</a>　<a href="' + dir + '/timings.json">耗时</a></p>').join("")}</details>
<footer><a href="ULW_COMPARISON.md">完整表格与复核方法</a><a href="NATIVE_VERIFICATION.md">原生验收</a><a href="EFFICIENCY.html">早期编程任务对照</a></footer></main></body></html>`;
writeFileSync(join(root, "ULW_COMPARISON.html"), html);
