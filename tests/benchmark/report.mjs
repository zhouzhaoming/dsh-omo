// Offline verification only. Running this report never starts a model request.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { zstdDecompressSync } from "node:zlib";
import { tasks, starter, instruction } from "./tasks.mjs";

const historical = process.argv.includes("--historical");
const root = process.env.OMO_BENCH_OUTPUT
  ? resolve(process.env.OMO_BENCH_OUTPUT)
  : fileURLToPath(
      new URL(
        historical ? "../../review/benchmark" : "../../review/benchmark-0.3.0",
        import.meta.url,
      ),
    );
const report = JSON.parse(readFileSync(join(root, "results.json"), "utf8"));
const judge = fileURLToPath(new URL("./judge.mjs", import.meta.url));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const archive = join(root, "dsh-omo-" + report.plugin + ".tgz");
if (report.archive) assert.equal(sha(readFileSync(archive)), report.archive);
for (const [name, digest] of Object.entries({
  "host.js": report.bundle,
  "upstream.js": report.upstream,
})) {
  if (!digest) continue;
  const packed = execFileSync(
    "tar",
    ["-xOf", archive, "package/dist/" + name],
    { windowsHide: true, maxBuffer: 32 * 1024 * 1024 },
  );
  assert.equal(sha(packed), digest);
}
const totals = (list, field) => list.reduce((n, row) => n + row[field], 0);
const fmt = (value) => value.toLocaleString("en-US");
const percent = (off, on) =>
  off === 0
    ? "—"
    : (on > off ? "+" : "") + ((on / off - 1) * 100).toFixed(2) + "%";
const durations = (seconds) => seconds.toFixed(2);
const partial = process.argv.includes("--partial");
const dir = process.env.OMO_BENCH_SESSIONS;
const raw = dir
  ? readdirSync(dir, { recursive: true }).filter((f) =>
      f.endsWith("session.v4.jsonl.zstd"),
    )
  : [];
const usageFile = join(root, "usage.json");
const usage = existsSync(usageFile)
  ? JSON.parse(readFileSync(usageFile, "utf8"))
  : {};
const runs = report.runs;
if (!partial)
  assert.equal(runs.length, tasks.length * 2, "等待完整的三组测试结果");
const seen = new Set();
function validateSolution(task, run) {
  const cwd = join(root, "solutions", task.id, run.mode);
  const options = {
    cwd,
    env: { SystemRoot: process.env.SystemRoot },
    windowsHide: true,
    encoding: "utf8",
    timeout: 15000,
  };
  const check = (script) => {
    const result = spawnSync(
      process.execPath,
      [
        "--permission",
        "--allow-fs-read=" + cwd,
        "--allow-fs-read=" + judge,
        script,
        task.id,
      ],
      options,
    );
    assert.equal(
      result.status,
      0,
      task.id + " " + run.mode + " " + script + " 检查失败",
    );
    return result.stdout.trim().split(/\r?\n/).at(-1);
  };
  const source = starter(task);
  assert.equal(run.startedWith, sha(JSON.stringify(source)));
  assert.ok(run.unchanged && run.smoke);
  assert.equal(
    readFileSync(join(cwd, "smoke.mjs"), "utf8"),
    source["smoke.mjs"],
  );
  check("smoke.mjs");
  const score = JSON.parse(check(judge));
  assert.deepEqual(score, run.quality);
  assert.equal(score.total, 12);
  run.solutionHash = sha(readFileSync(join(cwd, "solution.mjs")));
}
function validateSession(session) {
  if (dir) {
    const path = raw.find((item) => item.split(/[\\/]/).includes(session.id));
    assert.ok(path, session.id);
    const events = zstdDecompressSync(readFileSync(resolve(dir, path)))
      .toString("utf8")
      .trim()
      .split("\n")
      .map(JSON.parse);
    const all = events
      .filter((e) => e.type === "assistant/message")
      .map((e) => e.data.usage);
    assert.ok(all.every(Boolean));
    const sum = (field) => all.reduce((a, row) => a + (row[field] ?? 0), 0);
    usage[session.id] = {
      calls: all.length,
      inputs: sum("inputTokens"),
      outputs: sum("outputTokens"),
      cacheReads: sum("cacheReadTokens"),
      cacheWrites: sum("cacheWriteTokens"),
      tokens: sum("totalTokens"),
    };
  }
  const record = usage[session.id];
  assert.ok(record, "需要设置 OMO_BENCH_SESSIONS 以首次核验 DSH 原始日志");
  assert.equal(record.tokens, session.total);
  assert.equal(record.calls, session.calls);
  assert.equal(
    record.tokens,
    record.inputs + record.outputs + record.cacheReads + record.cacheWrites,
    "Token 分项和总数不符",
  );
  assert.equal(record.inputs, session.inputs);
  assert.equal(record.outputs, session.outputs);
  assert.ok(session.routes.length > 0);
  for (const identity of session.routes)
    assert.deepEqual(identity, report.identity);
  assert.ok(!seen.has(session.id));
  seen.add(session.id);
  return record;
}
for (const run of runs) {
  assert.ok(["OFF", "ULW"].includes(run.mode));
  const main = run.sessions.filter((s) => !s.parent);
  assert.equal(main.length, 1);
  assert.equal(main[0].total, run.mainTokens);
  assert.equal(
    totals(
      run.sessions.filter((s) => s.parent),
      "total",
    ),
    run.childTokens,
  );
  assert.ok(run.seconds > 0);
  assert.equal(
    run.sessions.reduce((count, s) => count + s.missingUsage, 0),
    0,
  );
  assert.equal(main[0].omo, run.mode === "ULW");
  assert.equal(main[0].ulw, run.mode === "ULW");
  assert.equal(run.missingUsage, 0);
  assert.equal(run.mainTokens, run.stepTokens);
  assert.ok(main[0].completed);
  assert.equal(run.childCount, run.sessions.length - 1);
  const native = run.sessions.map(validateSession);
  for (const k of ["inputs", "outputs", "calls", "tokens"])
    assert.equal(totals(native, k), run[k]);
  for (const k of ["cacheReads", "cacheWrites"]) run[k] = totals(native, k);
  assert.equal(run.childTokens + run.mainTokens, run.tokens);
  validateSolution(
    tasks.find((t) => t.id === run.id),
    run,
  );
  console.log(
    run.id,
    run.mode,
    run.quality.passed + "/12",
    run.tokens,
    run.seconds,
  );
}
if (dir)
  writeFileSync(
    usageFile,
    JSON.stringify(
      Object.fromEntries([...seen].map((id) => [id, usage[id]])),
      null,
      2,
    ) + "\n",
  );
if (partial) process.exit(0);
const pairs = tasks.map((task) => {
  const find = (mode) => runs.find((r) => r.id === task.id && r.mode === mode);
  const a = find("OFF"),
    b = find("ULW");
  assert.equal(a.startedWith, b.startedWith);
  assert.equal(runs.filter((r) => r.id === task.id).length, 2);
  return { name: task.name, off: a, ulw: b };
});
function aggregate(mode) {
  const items = runs.filter((r) => r.mode === mode);
  return {
    ...Object.fromEntries(
      [
        "tokens",
        "seconds",
        "inputs",
        "outputs",
        "cacheReads",
        "cacheWrites",
        "calls",
        "childCount",
        "childTokens",
        "attempts",
      ].map((k) => [k, totals(items, k)]),
    ),
    quality: {
      passed: totals(
        items.map((r) => r.quality),
        "passed",
      ),
      total: 36,
    },
  };
}
const off = aggregate("OFF"),
  ulw = aggregate("ULW");
const diff = (mode, key, format) =>
  (mode[key] >= off[key] ? "+" : "") + format(mode[key] - off[key]);
const score = (r) => r.quality.passed + "/" + r.quality.total;
const entries = [...pairs, { name: "合计", off, ulw }];
const uncached = (run) => run.tokens - run.cacheReads;
const relative = (group) => {
  const elapsed = group.seconds;
  return Math.floor(elapsed / 60) + " 分 " + (elapsed % 60).toFixed(2) + " 秒";
};
const faster = pairs.filter(({ off, ulw }) => ulw.seconds < off.seconds).length;
const smaller = pairs.filter(({ off, ulw }) => ulw.tokens < off.tokens).length;
const intro = [
  "# OMO ULW 与关闭 OMO 的实测对比",
  "",
  "在同一 DSH 模型与推理等级下，关闭 OMO 通过 " +
    score(off) +
    "，ULW 通过 " +
    score(ulw) +
    "。ULW 总 Token 相对关闭模式变化 " +
    percent(off.tokens, ulw.tokens) +
    "（" +
    diff(ulw, "tokens", fmt) +
    "），总耗时变化 " +
    percent(off.seconds, ulw.seconds) +
    "（" +
    diff(ulw, "seconds", durations) +
    " 秒）。",
  "",
  "| 任务 | 关闭 / ULW 通过 | 关闭 Token | ULW Token | Token 变化 | 关闭秒 | ULW 秒 | 耗时变化 |",
  "|---|---|---:|---:|---:|---:|---:|---:|",
  ...entries.map(
    ({ name, off: a, ulw: b }) =>
      "| " +
      [
        name,
        score(a) + " · " + score(b),
        fmt(a.tokens),
        fmt(b.tokens),
        percent(a.tokens, b.tokens),
        durations(a.seconds),
        durations(b.seconds),
        percent(a.seconds, b.seconds),
      ].join(" | ") +
      " |",
  ),
  "",
  "变化率以关闭 OMO 为基准。合计按六次运行的原始数值求和后计算。每项各运行一次，差值也受生成随机性、缓存命中、服务负载和网络影响。",
  "",
  "## 如何理解结果",
  "",
  "- 三组任务中，ULW 用时更短的有 " +
    faster +
    " 组，总 Token 更少的有 " +
    smaller +
    " 组。关闭 OMO 共耗时 " +
    relative(off) +
    "，ULW 共耗时 " +
    relative(ulw) +
    "。",
  "- 关闭 OMO 收到 " +
    off.calls +
    " 次模型响应，ULW 收到 " +
    ulw.calls +
    " 次。每次重新提交的历史内容也会计入总量。两组缓存读取量相差 " +
    diff(ulw, "cacheReads", fmt) +
    " Token。",
  "- 单独扣除缓存读取后，关闭 OMO 为 " +
    fmt(uncached(off)) +
    " Token，ULW 为 " +
    fmt(uncached(ulw)) +
    " Token，差异为 " +
    percent(uncached(off), uncached(ulw)) +
    "。此项保留缓存写入，用于解释差异，不能代替提供商的计费数据。",
  ...(off.quality.passed === ulw.quality.passed && !faster && !smaller
    ? [
        "- 如果目标是尽快通过这三道题的独立测试，关闭 OMO 更合适。测试没有给规划文档、过程说明或额外自测单独计分。不能据此判断长周期工程任务或多人协作的收益。",
      ]
    : []),
  "",
  ...(report.plugin === "0.3.0"
    ? [
        "本次固定使用 0.3.0。0.3.1 补充 LSP 查询名，0.3.2 新增临时推理等级、子任务保护和技能配置。本表只评价实测构建，后续版本的功能回归另见[原生验收](../NATIVE_VERIFICATION.md)。测量期间本机还执行了独立的插件回归，墙钟时间包含本机及远端的负载波动。",
        "",
      ]
    : []),
  "## 用量明细",
  "",
  "| 任务 | 模式 | 输入 | 缓存读 | 缓存写 | 输出 | 模型响应 | 子会话 | 子会话 Token |",
  "|---|---|---:|---:|---:|---:|---:|---:|---:|",
  ...entries.flatMap(({ name, off: a, ulw: b }) =>
    [a, b].map(
      (r, i) =>
        "| " +
        [
          name,
          i ? "ULW" : "关闭",
          ...[
            r.inputs,
            r.cacheReads,
            r.cacheWrites,
            r.outputs,
            r.calls,
            r.childCount,
            r.childTokens,
          ].map(fmt),
        ].join(" | ") +
        " |",
    ),
  ),
  "",
  "DSH 的 totalTokens 已含缓存读取与写入。上表各项经原生记录逐会话加总，主会话用量另与 CLI 的 step_end 交叉核对。Token 总数不能直接换算成账单金额。" +
    (ulw.childCount + off.childCount === 0
      ? "六次均未派生子会话，本轮只能评价单主会话下的工作方式，不能推断并行委派的速度。"
      : "子会话随父会话一并计入。"),
  "",
  "## 运行条件",
  "",
  "- 本轮开始于 " +
    new Date(report.started).toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour12: false,
    }) +
    "（北京时间）。DSH " +
    report.dsh +
    "，实测包 [dsh-omo " +
    report.plugin +
    "](dsh-omo-" +
    report.plugin +
    ".tgz)，Host SHA-256 为 " +
    report.bundle +
    "。此结论仅对应这一构建。",
  "- 同一 DSH 原生模型 " +
    report.identity.provider +
    "/" +
    report.identity.model +
    "，推理等级 " +
    report.identity.reasoningEffort +
    "。每次均在新目录和独立会话中执行。两组共享同一 profile，关闭模式为会话角色 off，启用模式为 Sisyphus 加 ulw 前缀。未强制委派，未强制开启 Goal。两组使用相同原生权限与工具配置。",
  "- 依次执行 " +
    runs.map((r) => r.id + " " + r.mode).join(" → ") +
    "。墙钟时间从启动 DSH 到 CLI 进程退出，含模型、工具、求解者自测与启动时间，不含外部评测。每轮要求模型自行补充边界测试。",
  "- 外部验证检查两组初始文件摘要、原始题面及冒烟测试未被改写，另在限制文件读取范围、禁止联网及子进程的 Node 权限模式中复跑每份提交的冒烟和 12 项外部判题。",
  "- 只统计 DSH 主会话和子会话的 assistant/message 用量，不含标题生成、准备探测或未返回用量的尝试。" +
    (runs.every((r) => !r.attempts)
      ? "各轮未记录额外尝试。"
      : runs
          .filter((r) => r.attempts)
          .map(
            (r) =>
              r.name +
              " " +
              r.mode +
              " 有 " +
              r.attempts +
              " 次 assistant/attempt",
          )
          .join("，") + "。这部分耗时已计入，无法从原生记录推算用量。"),
  "",
  "## 题目和复核",
  "",
  "两组共同指令为「" + instruction + "」",
  "",
  ...tasks.flatMap((t) => [
    "### " + t.name,
    "",
    t.spec,
    "",
    ...[...runs.filter((r) => r.id === t.id)].map(
      (r) =>
        "- [" +
        r.mode +
        " 的提交](solutions/" +
        t.id +
        "/" +
        r.mode +
        "/solution.mjs) · " +
        score(r) +
        " · SHA-256 " +
        r.solutionHash +
        (r.quality.failures.length
          ? " · 失败项 " + JSON.stringify(r.quality.failures)
          : ""),
    ),
    "",
  ]),
  "脱敏记录参见 [results.json](results.json) 和 [usage.json](usage.json)。[任务生成器](../../tests/benchmark/tasks.mjs) 与 [独立判题器](../../tests/benchmark/judge.mjs) 均保留在源码中。项目根目录运行 `node tests/benchmark/report.mjs" +
    (report.plugin === "0.1.0" ? " --historical" : "") +
    "` 可离线复核，不会再次调用模型。",
  "",
];
writeFileSync(join(root, "COMPARISON.md"), intro.join("\n"));
console.log({ off, ulw });
