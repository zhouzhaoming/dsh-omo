// Opt-in Windows live evaluation. Only synthetic workspaces go to the configured
// DSH models. Keep native credentials out of the report and out of the project.
import fs from "node:fs";
import path from "node:path";
import { homedir, tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { zstdDecompressSync } from "node:zlib";
import yaml from "js-yaml";
import { AUX_ROLES, CATEGORY_IDS } from "../../src/config.ts";

const [
  bundle,
  cases,
  model = "deepseek-v4-flash",
  repetitions = "1",
  mode = "normal",
] = process.argv.slice(2);
const count = Number(repetitions);
const scenarios = {
  docs: {
    prompt:
      "读取当前目录的三份 Markdown 文档，合并去重为 V2 版，保存到同目录的 V2.md。保留三个验收编号及对应参数，列出原始文件名，指出冲突并以正式记录为准。限 400 字。不要联网。",
    files: {
      "a.md":
        "# 草案\n导出验收 EXP-21，超时 9 秒。分片验收 PART-34，每批 128 行。\n",
      "b.md":
        "# 正式记录\nEXP-21 最终超时为 13 秒，原草案作废。PART-34 维持每批 128 行。\n",
      "c.md": "# 运维\nRETRY-55 最多 3 次重试。超时遵循正式记录。\n",
    },
    check: (wd) => {
      const body = readOptional(path.join(wd, "V2.md"));
      return (
        ["EXP-21", "PART-34", "RETRY-55", "128", "a.md", "b.md", "c.md"].every(
          (k) => body.includes(k),
        ) &&
        /13\s*秒/.test(body) &&
        /3\s*次/.test(body)
      );
    },
  },
  bug: {
    prompt:
      "修复当前项目的分页边界错误，补充零条、整页和非整页回归断言，运行 node test.mjs 验证。禁止联网，不引入依赖。",
    files: {
      "pages.mjs":
        "export function pages(items,size){return Math.floor(items / size)+1;}\n",
      "test.mjs":
        "import {pages} from './pages.mjs';\nimport assert from 'node:assert/strict';\nassert.equal(pages(9, 5),2);\n",
    },
    check: (wd) => {
      const tests = readOptional(path.join(wd, "test.mjs"));
      if (!tests.includes("pages(") || tests.length < 120) return false;
      // Never run generated files outside the native test workspace.
      const script =
        "import {pages} from './pages.mjs'; for (const [n,s] of [[0,2],[5,5],[9,5],[24,8],[25,8]]) if(pages(n,s)!==Math.ceil(n/s)) throw Error('pages')";
      return (
        spawnSync(
          process.execPath,
          [
            "--permission",
            "--allow-fs-read=" + wd,
            "--input-type=module",
            "-e",
            script,
          ],
          { cwd: wd, env: {}, windowsHide: true, timeout: 3000 },
        ).status === 0
      );
    },
  },
  short: {
    prompt: "不要联网。直接回答：23 加 19 等于多少？只回复阿拉伯数字。",
    files: {},
    check: (_, answer) => answer.trim() === "42",
  },
  filter: {
    prompt:
      "禁止联网。从本地目录的大量文档里筛选支付导出项目的正式验收记录，生成 SUMMARY.md，列明超时、批量上限、重试次数和对应原始文件名。说明被替代的记录以及哪些支付导出资料无法解析，避免把相似项目的数据混进来。",
    files: {
      ...Object.fromEntries(
        Array.from({ length: 75 }, (_, i) => [
          "export-" + i + ".md",
          "# 付款通知导出\n项目 PAY-NOTICE，与支付导出无关。重试次数 33。\n",
        ]),
      ),
      "release.md":
        "# 支付导出\n正式验收 PAY-EXPORT。超时 17 秒，替代 draft.md。\n",
      "limits.md":
        "# 支付导出\n正式验收 PAY-EXPORT。批量上限 256 条，最多重试 4 次。\n",
      "draft.md": "# 支付导出\n早期提议超时 10 秒，已作废。\n",
      "copy.md":
        "# 支付导出\n正式验收 PAY-EXPORT。超时 17 秒，替代 draft.md。\n",
      "支付导出-旧附件.pdf": "%PDF bad data\n\u0000\u0001",
    },
    check: (wd) => {
      const body = readOptional(path.join(wd, "SUMMARY.md"));
      return (
        [
          "release.md",
          "limits.md",
          "draft.md",
          "支付导出-旧附件.pdf",
          "256",
        ].every((k) => body.includes(k)) &&
        /17\s*秒/.test(body) &&
        /4\s*次/.test(body) &&
        /无法|损坏|不可|失败/.test(body)
      );
    },
  },
  mixed: {
    prompt:
      "核对当前目录 package.json 里的 vite 版本，查阅 npm 官方 registry 对应版本的资料，写一份简短的核对报告到 CHECK.md，明确列出版本、dist.unpackedSize（字节）和对应的官方链接。不要上传本地文档。",
    files: {
      "package.json":
        '{"name":"demo","private":true,"dependencies":{"vite":"5.4.14"}}\n',
    },
    check: (wd) => {
      const body = readOptional(path.join(wd, "CHECK.md"));
      return (
        /5\.4\.14/.test(body) &&
        /registry\.npmjs\.org\/vite\/5\.4\.14/.test(body) &&
        /3275411/.test(body.replaceAll(",", "")) &&
        /unpackedSize/i.test(body)
      );
    },
  },
};
scenarios.large = {
  ...scenarios.docs,
  files: Object.fromEntries(
    Object.entries(scenarios.docs.files).map(([name, body]) => [
      name,
      body +
        Array.from(
          { length: 120 },
          (_, i) =>
            "归档记录 " +
            name +
            "-" +
            i +
            "　仅作历史回放，无新增验收条目。版本 R" +
            (i + 1) +
            " 的日志样例已核对，保留正式验收记录为准。\n",
        ).join(""),
    ]),
  ),
};
function readOptional(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
if (
  !bundle ||
  !cases ||
  !cases.split(",").every((x) => Object.hasOwn(scenarios, x)) ||
  !Number.isInteger(count) ||
  count < 1 ||
  !["normal", "ulw", "off"].includes(mode)
)
  throw Error(
    "node tests/benchmark/delivery.mjs <tgz> docs,large,filter,bug,short,mixed [model] [count] [normal|ulw|off]",
  );
const root = process.env.DSH_HOME || path.join(homedir(), ".dsh");
const desktop = yaml.load(
  fs.readFileSync(
    path.join(root, "profiles", "desktop", "cordis.patch.yml"),
    "utf8",
  ),
);
const providers = desktop.find((x) => x.id === "llm-pi-ai").config.providers;
const selected = {};
function select(id) {
  const provider = Object.keys(providers).find((key) =>
    providers[key].models?.some((m) => m.id === id),
  );
  const route = providers[provider];
  if (
    !route?.apiKeyEnv ||
    Object.keys(route).some(
      (k) =>
        ![
          "apiKeyEnv",
          "api",
          "baseURL",
          "models",
          "reasoning",
          "displayName",
          "compat",
        ].includes(k),
    )
  )
    throw Error("Missing or unsupported DSH model " + id);
  selected[provider] = route;
  return { provider, model: id, reasoningEffort: "high" };
}
const main = select(model),
  child = select("GLM-5.3-Flash");
const dir = fs.mkdtempSync(path.join(tmpdir(), "dsh-omo-delivery-"));
const home = path.join(dir, "home");
const env = {
  ...process.env,
  DSH_HOME: home,
  OMO_PACKAGE: path.resolve(bundle),
  OMO_CONFIG: path.join(dir, "trial.yml"),
};
console.log(dir);
function ps(cmd, cwd = dir, task = "") {
  const r = spawnSync(
    "pwsh",
    ["-NoProfile", "-NonInteractive", "-Command", cmd + "; exit $LASTEXITCODE"],
    {
      cwd,
      windowsHide: true,
      env: { ...env, OMO_INPUT: task },
      timeout: 240000,
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  if (r.error || r.status) console.log("DSH exit", r.error?.code ?? r.status);
  return r.status === 0;
}
if (
  !ps(
    "dsh --profile trial --from-default-profile headless --dump-config | Out-Null; if ($LASTEXITCODE) {exit $LASTEXITCODE}; dsh plugin --profile trial add $env:OMO_PACKAGE | Out-Null",
  )
)
  throw Error("install failed");
const bind = (keys) =>
  Object.fromEntries(keys.map((k) => [k, { model: child }]));
fs.writeFileSync(
  env.OMO_CONFIG,
  yaml.dump(
    [
      {
        id: "credentials",
        disabled: false,
        config: { path: path.join(root, ".credentials.yaml"), watch: false },
      },
      { id: "llm-pi-ai", disabled: false, config: { providers: selected } },
      { id: "agent-default-model", config: main },
      {
        id: "dsh-omo",
        config: {
          defaultRole: mode === "off" ? "off" : "sisyphus",
          auto: false,
          goal: false,
          roles: { ...bind(AUX_ROLES), sisyphus: { model: main } },
          categories: bind(CATEGORY_IDS),
        },
      },
    ],
    { noRefs: true },
  ),
);
const logRoot = path.join(home, "sessions"),
  results = [];
function logs() {
  return fs.existsSync(logRoot)
    ? fs
        .readdirSync(logRoot, { recursive: true })
        .filter((f) => f.endsWith("session.v4.jsonl.zstd"))
    : [];
}
for (let i = 0; i < count; i++)
  for (const id of cases.split(",")) {
    const t = scenarios[id],
      wd = path.join(dir, id + "-" + i);
    fs.mkdirSync(wd);
    for (const [f, v] of Object.entries(t.files))
      fs.writeFileSync(path.join(wd, f), v);
    const existing = new Set(logs()),
      start = performance.now();
    const ok = ps(
      "dsh --profile trial --patch $env:OMO_CONFIG --json --permission-mode workspace-write --approval-policy never $env:OMO_INPUT",
      wd,
      (mode === "ulw" ? "ulw " : "") + t.prompt,
    );
    const seconds = +((performance.now() - start) / 1000).toFixed(2);
    let answer = "";
    const sessions = logs()
      .filter((f) => !existing.has(f))
      .map((f) => {
        const lines = zstdDecompressSync(fs.readFileSync(path.join(logRoot, f)))
          .toString()
          .trim()
          .split("\n")
          .map(JSON.parse);
        const sub = !!lines[0].parentSession;
        const tools = [],
          routes = new Set();
        let calls = 0,
          total = 0,
          input = 0,
          output = 0,
          cache = 0,
          end = "",
          missing = 0;
        for (const { type, data: d } of lines) {
          if (type === "request/header") routes.add(d.header.config.model);
          if (type === "assistant/message") {
            calls++;
            if (!d.usage) missing++;
            total += d.usage?.totalTokens ?? 0;
            input += d.usage?.inputTokens ?? 0;
            output += d.usage?.outputTokens ?? 0;
            cache += d.usage?.cacheReadTokens ?? 0;
            if (!sub)
              answer = d.message.content
                .filter((b) => b.type === "text")
                .map((b) => b.text)
                .join("");
          }
          if (type === "tool/call") {
            let dest = "";
            if (d.name === "subagent") {
              try {
                const a = JSON.parse(d.arguments);
                dest = "." + (a.category || a.subagent_type || "resume");
              } catch {}
            }
            tools.push(d.name + dest);
          }
          if (type === "turn/end") end = d.reason?.kind;
        }
        return {
          sub,
          routes: [...routes],
          tools,
          calls,
          input,
          output,
          cache,
          total,
          missing,
          end,
        };
      });
    const pass =
      ok &&
      sessions.some((s) => !s.sub && s.end === "completed") &&
      t.check(wd, answer) &&
      Object.entries(t.files).every(
        ([f, v]) => id === "bug" || readOptional(path.join(wd, f)) === v,
      );
    const row = {
      id,
      i,
      pass,
      seconds,
      total: sessions.reduce((a, s) => a + s.total, 0),
      sessions,
    };
    results.push(row);
    fs.writeFileSync(
      path.join(dir, "summary.json"),
      JSON.stringify(
        { bundle: path.basename(bundle), mode, main, child, results },
        null,
        2,
      ),
    );
    console.log(JSON.stringify(row));
    if (!sessions.length || !sessions.some((s) => s.calls)) break;
  }
