import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir, homedir } from "node:os";
import { zstdDecompressSync, gunzipSync } from "node:zlib";
import yaml from "js-yaml";
import { tasks, starter, instruction } from "./tasks.mjs";
import { scenarios, grade, scenarioFiles, sources } from "./scenarios.mjs";
import { AUX_ROLES, ROLE_IDS, CATEGORY_IDS } from "../../src/config.ts";

const mixed = process.argv.includes("--mixed");
const repeatOnline = mixed && process.argv.includes("--online-only");
const base = fileURLToPath(new URL("../../", import.meta.url));
const target = process.env.OMO_BENCH_OUTPUT
  ? path.resolve(process.env.OMO_BENCH_OUTPUT)
  : path.join(
      base,
      "review",
      "benchmark",
      "runs",
      new Date().toISOString().replace(/[:.]/g, "-"),
    );
const dir = fs.mkdtempSync(path.join(tmpdir(), "omo-compare-"));
const data = path.join(dir, "home");
const native = process.env.DSH_HOME || path.join(homedir(), ".dsh");
const read = (p) => fs.readFileSync(p, "utf8");
const write = (p, s) => fs.writeFileSync(p, s, "utf8");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const report = path.join(target, "results.json");
const isProbe = process.argv.includes("--probe");
if (fs.existsSync(report))
  throw Error("请指定新的 OMO_BENCH_OUTPUT 目录，保留已有成绩。");
const env = { ...process.env, DSH_HOME: data, OMO_PLUGIN_PATH: base };
const powershell = ["-NoLogo", "-NonInteractive", "-NoProfile", "-Command"];
const ps = (cmd) =>
  execFileSync("pwsh", [...powershell, cmd], {
    env,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
const desktop = yaml.load(
  read(path.join(native, "profiles", "desktop", "cordis.patch.yml")),
);
const selection = desktop.find(
  (row) => row.id === "agent-default-model",
).config;
const provider = selection.provider;
const model = selection.model;
const providers = desktop.find((row) => row.id === "llm-pi-ai")?.config
  ?.providers;
const route = providers?.[provider];
const comparisonModel = mixed ? process.env.OMO_BENCH_MAIN : undefined;
const comparisonProvider =
  comparisonModel &&
  Object.keys(providers ?? {}).find((id) =>
    providers[id]?.models?.some((m) => m.id === comparisonModel),
  );
if (
  comparisonModel &&
  (!comparisonProvider || !providers[comparisonProvider]?.apiKeyEnv)
)
  throw Error("所选主模型未在 DSH 的已有模型中找到。");
const usedRoutes = {
  [provider]: route,
  ...(comparisonProvider
    ? { [comparisonProvider]: providers[comparisonProvider] }
    : {}),
};
if (!route?.apiKeyEnv || !route.models?.some((m) => m.id === model))
  throw Error("当前桌面模型需要已配置的原生 DSH 模型引用。");
if (
  Object.values(usedRoutes).some((route) =>
    Object.keys(route).some(
      (k) =>
        ![
          "apiKeyEnv",
          "api",
          "models",
          "reasoning",
          "baseURL",
          "displayName",
          "compat",
        ].includes(k),
    ),
  )
)
  throw Error("模型行包含未识别字段，未复制。");
const identity = comparisonModel
  ? { provider: comparisonProvider, model: comparisonModel }
  : {
      provider,
      model,
      reasoningEffort: process.env.OMO_BENCH_LEVEL || "high",
    };
const childIdentity = mixed
  ? { provider, model: "GLM-5.3-Flash", reasoningEffort: "low" }
  : identity;
if (
  mixed &&
  (model !== "deepseek-v4-flash" ||
    !route.models.some(
      (m) => m.id === childIdentity.model && m.reasoningEfforts?.low,
    ))
)
  throw Error("请核对桌面 DSH 中主模型和 GLM 快速模型。");
const evidence = {
  ...(mixed
    ? {
        childIdentity,
        workload: comparisonModel ? "alternative-main" : "mixed",
        prompts: scenarios.map((t) => ({ id: t.id, prompt: t.prompt })),
      }
    : {}),
  dsh: ps("dsh --version").trim(),
  plugin: JSON.parse(read(path.join(base, "package.json"))).version,
  bundle: hash(fs.readFileSync(path.join(base, "dist", "host.js"))),
  identity,
  started: new Date().toISOString(),
  runs: [],
};
fs.mkdirSync(target, { recursive: true });
// Freeze the actual installation before any model calls. A benchmark of a
// directory link could silently pick up unrelated edits during a long run.
const archiveName = "dsh-omo-" + evidence.plugin + ".tgz";
const bundlePath = path.join(base, "review", "release", archiveName);
const frozen = path.join(target, archiveName);
if (!fs.existsSync(bundlePath))
  throw Error("请先在 review/release 中生成当前构建的安装包。");
fs.copyFileSync(bundlePath, frozen, fs.constants.COPYFILE_EXCL);
for (const name of [
  "package.json",
  "dist/host.js",
  "dist/client.js",
  "dist/upstream.js",
]) {
  const packed = execFileSync("tar", ["-xOf", frozen, "package/" + name], {
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (hash(packed) !== hash(fs.readFileSync(path.join(base, name))))
    throw Error("安装包与当前文件不一致 " + name);
}
env.OMO_PLUGIN_PATH = frozen;
evidence.archive = hash(fs.readFileSync(frozen));
evidence.upstream = hash(
  fs.readFileSync(path.join(base, "dist", "upstream.js")),
);
console.log(
  "Benchmark profile",
  path.basename(dir),
  "archive",
  evidence.archive,
);
ps(
  "dsh --profile ab --from-default-profile headless --dump-config | Out-Null; if($LASTEXITCODE){exit $LASTEXITCODE}; dsh plugin --profile ab add $env:OMO_PLUGIN_PATH | Out-Null; exit $LASTEXITCODE",
);
const configPath = path.join(dir, "run.yml");
function configure(enabled) {
  const bindings = (ids) =>
    Object.fromEntries(
      ids.map((id) => [
        id,
        {
          model:
            mixed && (AUX_ROLES.includes(id) || CATEGORY_IDS.includes(id))
              ? childIdentity
              : identity,
        },
      ]),
    );
  const config = {
    defaultRole: enabled ? "sisyphus" : "off",
    auto: false,
    goal: false,
    roles: bindings(ROLE_IDS),
    categories: bindings(CATEGORY_IDS),
  };
  // DSH resolves its own existing credential reference. The runner never reads its value.
  write(
    configPath,
    yaml.dump(
      [
        {
          id: "credentials",
          disabled: false,
          config: {
            path: path.join(native, ".credentials.yaml"),
            watch: false,
          },
        },
        {
          id: "llm-pi-ai",
          disabled: false,
          config: { providers: usedRoutes },
        },
        { id: "agent-default-model", config: identity },
        { id: "dsh-omo", config },
      ],
      { noRefs: true },
    ),
  );
}
function artifacts(sessionId) {
  const root = path.join(data, "sessions");
  const files = fs
    .readdirSync(root, { recursive: true })
    .filter((f) => f.endsWith("session.v4.jsonl.zstd"));
  const owned = files.find((f) => f.split(path.sep).includes(sessionId));
  if (!owned) throw Error("Missing DSH Session for " + sessionId);
  const bucket = path.dirname(path.dirname(owned));
  const sessions = [];
  for (const file of files.filter(
    (f) => path.dirname(path.dirname(f)) === bucket,
  )) {
    const logs = zstdDecompressSync(fs.readFileSync(path.join(root, file)))
      .toString("utf8")
      .trim()
      .split("\n")
      .map(JSON.parse);
    const h = logs[0];
    const item = {
      id: h.id,
      parent: h.parentSession ?? null,
      depth: h.delegationDepth ?? 0,
      inputs: 0,
      outputs: 0,
      total: 0,
      calls: 0,
      attempts: 0,
      missingUsage: 0,
      tools: [],
      routes: [],
      omo: false,
      ulw: false,
      completed: false,
    };
    if (mixed) {
      const find = (type) =>
        logs.filter((e) => e.type === type).map((e) => e.data);
      const match = JSON.stringify(find("user/message")).match(
        /ULW read-only assignment: (explore|oracle|librarian|metis)/,
      );
      if (h.parentSession && match) item.specialist = match[1];
      item.sources = [];
      const results = find("tool/result");
      for (const c of find("tool/call")) {
        if (c.name !== "web_fetch") continue;
        const r = results.find((r) => r.message.toolCallId === c.callId);
        const raw = JSON.stringify(c);
        const url = sources.find((url) => raw.includes(url));
        const content =
          r?.message?.content?.map((p) => p.text ?? "").join("\n") ?? "";
        if (url && r && !r.message.isError && content.includes("unpackedSize"))
          item.sources.push(url);
      }
      if (h.id === sessionId) {
        const last = find("assistant/message").at(-1);
        item.finalText =
          last?.message.content
            .filter((p) => p.type === "text")
            .map((p) => p.text)
            .join("\n") ?? "";
      }
    }
    item.cacheReads = 0;
    item.cacheWrites = 0;
    for (const event of logs) {
      const d = event.data;
      if (event.type === "system/message") {
        const text = d.message.content.map((part) => part.text).join("\n");
        item.omo ||= text.includes("DSH integration:");
        item.ulw ||= text.includes("ULTRAWORK MODE ENABLED");
      }
      if (event.type === "request/header") {
        const { provider, model, reasoningEffort } = d.header.config;
        item.routes.push({ provider, model, reasoningEffort });
      }
      if (event.type === "assistant/attempt") item.attempts++;
      if (event.type === "assistant/message") {
        item.calls++;
        if (!d.usage) item.missingUsage++;
        else {
          item.inputs += d.usage.inputTokens ?? 0;
          item.outputs += d.usage.outputTokens ?? 0;
          item.cacheReads += d.usage.cacheReadTokens ?? 0;
          item.cacheWrites += d.usage.cacheWriteTokens ?? 0;
          item.total +=
            d.usage.totalTokens ?? d.usage.inputTokens + d.usage.outputTokens;
        }
      }
      if (event.type === "tool/call")
        item.tools.push(d.name ?? d.call?.name ?? d.toolName ?? "tool");
      if (event.type === "turn/end")
        item.completed = d.reason?.kind === "completed";
    }
    sessions.push(item);
  }
  const included = new Set([sessionId]);
  for (let i = 0; i < sessions.length; i++)
    for (const row of sessions)
      if (included.has(row.parent)) included.add(row.id);
  if (included.size !== sessions.length)
    throw Error(
      "Unexpected unrelated or orphaned session in new task workspace",
    );
  return sessions;
}
async function run(t, enabled, probe = false) {
  configure(enabled);
  const kind = enabled ? "ULW" : "OFF";
  const wd = path.join(dir, t.id + "-" + kind.toLowerCase());
  fs.mkdirSync(wd);
  const initial = mixed
    ? t.id === "local"
      ? JSON.parse(
          gunzipSync(
            fs.readFileSync(
              path.join(base, "review", "benchmark-0.6.0", "source.json.gz"),
            ),
          ),
        )
      : scenarioFiles(t)
    : starter(t);
  if (
    mixed &&
    Object.keys(initial).some(
      (n) => !/^src\/(?:host\/)?[a-z0-9-]+\.ts$/.test(n),
    )
  )
    throw Error("Invalid benchmark fixture path");
  for (const [name, value] of Object.entries(initial)) {
    fs.mkdirSync(path.dirname(path.join(wd, name)), { recursive: true });
    write(path.join(wd, name), value);
  }
  const task =
    (enabled ? "ulw " : "") +
    (probe
      ? "请回复 OMO_READY。不要使用任何工具。"
      : mixed
        ? t.prompt
        : instruction);
  let sessionId,
    reason,
    stepTokens = 0,
    stderr = "",
    partial = "";
  const start = performance.now();
  const child = spawn(
    "pwsh",
    [
      ...powershell,
      "dsh --profile ab --patch $env:OMO_PATCH --json --permission-mode workspace-write --approval-policy never $env:OMO_TASK; exit $LASTEXITCODE",
    ],
    {
      cwd: wd,
      env: { ...env, OMO_PATCH: configPath, OMO_TASK: task },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  console.log(t.id, kind, "start", new Date().toISOString());
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    partial += chunk;
    const rows = partial.split(/\r?\n/);
    partial = rows.pop() ?? "";
    for (const row of rows) {
      let event;
      try {
        event = JSON.parse(row);
      } catch {
        continue;
      }
      if (event.type === "session") sessionId = event.sessionId;
      if (event.type === "status" && event.phase === "step_end") {
        stepTokens += event.usage?.totalTokens ?? 0;
        console.log(
          t.id,
          kind,
          "step",
          event.step,
          stepTokens,
          ((performance.now() - start) / 1000).toFixed(1) + "s",
        );
      }
      if (event.type === "final") reason = event.reason?.kind;
    }
  });
  child.stderr.on("data", (s) => {
    stderr += s;
  });
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  const seconds = Number(((performance.now() - start) / 1000).toFixed(2));
  if (!sessionId || code !== 0 || reason !== "completed") {
    const diagnostic =
      stderr.match(
        /(?:AUTH|MISSING_CREDENTIAL|INVALID_REQUEST|RATE_LIMIT|TIMEOUT|CONTEXT_LENGTH|CONFIG_ERROR|UNSUPPORTED_[A-Z_]+)/,
      )?.[0] ?? "runtime error";
    throw Error(
      t.id +
        " " +
        kind +
        " failed: " +
        diagnostic +
        " exit=" +
        code +
        " session=" +
        (sessionId ?? "none"),
    );
  }
  const sessions = artifacts(sessionId);
  const main = sessions.find((r) => r.id === sessionId);
  if (main.omo !== enabled || main.ulw !== enabled)
    throw Error(
      "DSH did not apply the requested mode: " +
        JSON.stringify({ kind, omo: main.omo, ulw: main.ulw }),
    );
  if (
    sessions.some((r) =>
      r.routes.some((entry) => {
        const selected = r.parent ? childIdentity : identity;
        return (
          entry.provider !== selected.provider ||
          entry.model !== selected.model ||
          entry.reasoningEffort !== selected.reasoningEffort
        );
      }),
    )
  )
    throw Error("Model changed in benchmark");
  const sum = (k) => sessions.reduce((s, it) => s + it[k], 0);
  const run = {
    id: t.id,
    name: t.name,
    mode: kind,
    startedWith: hash(JSON.stringify(initial)),
    seconds,
    mainTokens: main.total,
    childTokens: sum("total") - main.total,
    childCount: sessions.length - 1,
    inputs: sum("inputs"),
    outputs: sum("outputs"),
    tokens: sum("total"),
    calls: sum("calls"),
    stepTokens,
    missingUsage: sum("missingUsage"),
    attempts: sum("attempts"),
    sessions,
  };
  if (mixed) {
    const direct = sessions.filter((s) => s.parent === sessionId);
    if (enabled && new Set(direct.map((r) => r.id)).size < 2)
      throw Error("ULW 未启动两个不同的原生子代理。");
    if (!probe) {
      Object.assign(run, grade(t.id, main.finalText, initial));
      run.unchanged = Object.entries(initial).every(
        ([n, s]) =>
          fs.existsSync(path.join(wd, n)) && read(path.join(wd, n)) === s,
      );
      run.sourceCount = new Set(sessions.flatMap((s) => s.sources)).size;
    }
    delete main.finalText;
  } else if (!probe) {
    const judge = fileURLToPath(new URL("./judge.mjs", import.meta.url));
    const options = {
      cwd: wd,
      windowsHide: true,
      timeout: 15000,
      encoding: "utf8",
      env: { SystemRoot: process.env.SystemRoot },
    };
    const evaluate = spawnSync(
      process.execPath,
      [
        "--permission",
        "--allow-fs-read=" + wd,
        "--allow-fs-read=" + judge,
        judge,
        t.id,
      ],
      options,
    );
    try {
      run.quality = JSON.parse(evaluate.stdout.trim().split(/\r?\n/).at(-1));
    } catch {
      run.quality = {
        passed: 0,
        total: 12,
        failures: [evaluate.error?.code ?? "judge-failed"],
      };
    }
    run.unchanged = ["TASK.md", "smoke.mjs"].every(
      (n) =>
        fs.existsSync(path.join(wd, n)) &&
        read(path.join(wd, n)) === initial[n],
    );
    run.smoke =
      spawnSync(
        process.execPath,
        ["--permission", "--allow-fs-read=" + wd, "smoke.mjs"],
        options,
      ).status === 0;
    const deliverable = path.join(target, "solutions", t.id, kind);
    fs.mkdirSync(deliverable, { recursive: true });
    for (const filename of fs.readdirSync(wd))
      if (
        /^[a-zA-Z0-9._-]+\.mjs$/.test(filename) &&
        fs.lstatSync(path.join(wd, filename)).isFile()
      )
        fs.copyFileSync(
          path.join(wd, filename),
          path.join(deliverable, filename),
        );
  }
  console.log(
    t.id,
    kind,
    seconds + "s",
    run.tokens + " tokens",
    run.childCount + " children",
    run.quality?.passed ?? "probe",
  );
  evidence.runs.push(run);
  const usage = Object.fromEntries(
    evidence.runs
      .flatMap((r) => r.sessions)
      .map((s) => [
        s.id,
        {
          calls: s.calls,
          inputs: s.inputs,
          outputs: s.outputs,
          cacheReads: s.cacheReads,
          cacheWrites: s.cacheWrites,
          tokens: s.total,
        },
      ]),
  );
  write(path.join(target, "usage.json"), JSON.stringify(usage, null, 2) + "\n");
  write(
    isProbe ? path.join(target, "probe.json") : report,
    JSON.stringify(evidence, null, 2) + "\n",
  );
}
try {
  if (isProbe) {
    await run(tasks[0], false, true);
    await run(tasks[0], true, true);
  } else
    for (const [index, task] of (repeatOnline
      ? scenarios.slice(0, 1)
      : mixed
        ? scenarios
        : tasks
    ).entries())
      for (const enabled of comparisonModel
        ? [true]
        : index % 2
          ? [true, false]
          : [false, true])
        await run(task, enabled);
} finally {
  if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
}
