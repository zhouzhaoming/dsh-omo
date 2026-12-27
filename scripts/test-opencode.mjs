// Run pinned OmO OpenCode tests against this plugin's own vendored code and
// build adapters. Only test inputs come from the supplied upstream checkout.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { resolver } from "./build-upstream.mjs";
import shared from "../tests/opencode-files.json" with { type: "json" };
import primary from "../tests/opencode-primary-files.json" with { type: "json" };

if (!process.argv[2] || process.env.OMO_UPSTREAM_SOURCE)
  throw Error(
    "Supply an OmO checkout, and unset OMO_UPSTREAM_SOURCE to test DSH's vendored code.",
  );
const mode = process.argv[3] ?? "--probe";
if (
  !["--probe", "--portable", "--primary"].includes(mode) ||
  process.argv.length > 4
)
  throw Error(
    "Usage: node scripts/test-opencode.mjs <checkout> [--probe|--portable|--primary]",
  );
// Include host-only hooks in the role probe. A missing dependency must
// remain visible even when the corresponding DSH behavior has its own test.
const files = mode === "--primary" ? primary : shared;
const src = "packages/omo-opencode/src";
// These suites also exercise the OpenCode host, omitted providers, or an
// OS-specific symlink fixture. Keep them visible in the full diagnostic run.
const hostSpecific = new Set([
  "agents/builtin-agents/resolve-file-uri.test.ts",
  "agents/native-model-prompt.test.ts",
  "agents/refusal-rule.test.ts",
  "features/background-agent/session-existence.test.ts",
  "features/background-agent/session-status-classifier.test.ts",
  "features/background-agent/task-poller.test.ts",
  "hooks/team-mode-status-injector/hook.test.ts",
]);
const root = resolve(".qa-bundle");
mkdirSync(root, { recursive: true });
const run = mkdtempSync(join(root, "opencode-"));
const env = {
  ...process.env,
  HOME: run,
  USERPROFILE: run,
  TEMP: run,
  TMP: run,
  OMO_HOME: join(run, ".omo"),
};
function upstreamTest(file, sha) {
  const text = readFileSync(
    join(process.argv[2], src, file),
    "utf8",
  ).replaceAll("\r\n", "\n");
  const id = createHash("sha1")
    .update("blob " + Buffer.byteLength(text) + "\0")
    .update(text)
    .digest("hex");
  if (id !== sha) throw Error("Upstream test revision mismatch: " + file);
  return text;
}
const results = [];
for (const [file, { sha, tests }] of Object.entries(files)) {
  if (mode === "--portable" && hostSpecific.has(file)) continue;
  const text = upstreamTest(file, sha);
  const dynamic = file === "shared/logger.test.ts";
  const target = join(
    run,
    file.replaceAll("/", "-").replace(/\.ts$/, dynamic ? ".ts" : ".mjs"),
  );
  const local = resolve("src/upstream/vendor", src, file);
  // This test launches a second Bun process by a path relative to the test.
  // Bundle its fixture against the same DSH sources before counting any tests.
  const child =
    file === "hooks/prometheus-md-only/guarded-executor.test.ts"
      ? upstreamTest(
          "hooks/prometheus-md-only/fixtures/guarded-hashline.ts",
          "73c7e1f073325faca5f0d4cd0b77af93675de017",
        )
      : undefined;
  try {
    if (child) {
      await build({
        stdin: {
          contents: child,
          resolveDir: join(dirname(local), "fixtures"),
          loader: "ts",
        },
        outfile: join(run, "fixtures/guarded-hashline.ts"),
        bundle: true,
        platform: "node",
        format: "esm",
        plugins: [resolver],
        external: ["zod"],
        logLevel: "silent",
      });
    }
    // The logger test uses a query string to get an isolated module per test.
    // esbuild cannot inline a dynamic import that includes a runtime nonce.
    if (dynamic) {
      await build({
        entryPoints: [join(dirname(local), "logger.ts")],
        outfile: join(run, "logger.js"),
        bundle: true,
        platform: "node",
        format: "esm",
        target: "node22",
        plugins: [resolver],
        external: ["zod"],
        logLevel: "silent",
      });
      writeFileSync(target, text);
    } else
      await build({
        stdin: {
          contents: text,
          resolveDir: dirname(local),
          sourcefile: local,
          loader: "ts",
        },
        outfile: target,
        bundle: true,
        platform: "node",
        format: "esm",
        target: "node22",
        plugins: [resolver],
        external: ["bun:test", "zod"],
        loader: { ".md": "text" },
        logLevel: "silent",
      });
  } catch (e) {
    results.push({
      file,
      expected: tests,
      status: "build-error",
      error: String(e.message).slice(0, 600),
    });
    continue;
  }
  const test = spawnSync(
    "bun",
    ["test", "--timeout", "20000", "./" + target.slice(run.length + 1)],
    {
      cwd: run,
      env,
      encoding: "utf8",
      windowsHide: true,
      timeout: 60000,
    },
  );
  if (test.error) throw test.error;
  const log = test.stdout + test.stderr;
  writeFileSync(target + ".log", log);
  const count = (word) =>
    Number(
      log.match(new RegExp("^\\s*(\\d+) " + word + "\\s*$", "m"))?.[1] || 0,
    );
  const pass = count("pass"),
    fail = count("fail"),
    skip = count("skip");
  results.push({
    file,
    expected: tests,
    status:
      test.status === 0 && pass === tests && !fail && !skip ? "pass" : "fail",
    pass,
    fail,
    skip,
  });
}
writeFileSync(
  join(run, "summary.json"),
  JSON.stringify(results, null, 2) + "\n",
);
console.log(run);
console.log(
  results.length +
    " files evaluated / " +
    Object.keys(files).length +
    " pinned",
);
console.table(
  results
    .filter((r) => r.status !== "pass")
    .map(({ file, status, pass, fail }) => ({ file, status, pass, fail })),
);
console.log(
  Object.fromEntries(
    ["pass", "fail", "skip"].map((k) => [
      k,
      results.reduce((s, r) => s + (r[k] || 0), 0),
    ]),
  ),
);
if (results.some((r) => r.status !== "pass")) process.exitCode = 1;
