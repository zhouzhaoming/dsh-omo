import { build } from "esbuild";
import { resolvePreset } from "@code-yeongyu/senpi/prompt-presets";
import {
  getBuiltinModels,
  getBuiltinProviders,
} from "@earendil-works/pi-ai/providers/all";
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const cwd = process.cwd();
const source =
  process.env.OMO_UPSTREAM_SOURCE || path.resolve("src/upstream/vendor");
const packages = path.join(source, "packages");
const entry = path.resolve("src/upstream/entry.ts");

// DSH owns the model catalog. Only a few upstream identities require a
// display name or explicit preset to select the same prompt as the full row.
function promptAliases() {
  const aliases = [];
  const preset = (model) => resolvePreset(model, { promptPreset: "auto" });
  for (const provider of getBuiltinProviders()) {
    for (const model of getBuiltinModels(provider)) {
      const { id, name, promptPreset } = model;
      const full = preset(model);
      const matches = (identity) => {
        const resolved = preset(identity);
        return (
          full?.name === resolved?.name && full?.prompt === resolved?.prompt
        );
      };
      if (matches({ provider, id })) continue;
      const alias = { provider, id, name, promptPreset };
      if (!matches(alias))
        throw Error("Unsupported preset lookup: " + provider + "/" + id);
      aliases.push([provider + "/" + id, alias]);
    }
  }
  return aliases;
}

const resolver = {
  name: "upstream-workspace",
  setup(build) {
    build.onResolve({ filter: /^@omo-source\// }, async (args) =>
      build.resolve(
        path.join(
          packages,
          "omo-opencode/src",
          args.path.slice("@omo-source/".length),
        ),
        { resolveDir: cwd, kind: args.kind },
      ),
    );
    build.onResolve({ filter: /^@oh-my-opencode\// }, async (args) => {
      const [name, ...tail] = args.path
        .slice("@oh-my-opencode/".length)
        .split("/");
      const root = path.join(packages, name);
      const subpath = tail.join("/");
      const target =
        name === "shared-skills"
          ? path.join(root, subpath ? `${subpath}.mjs` : "index.mjs")
          : tail.length
            ? path.join(
                root,
                subpath.startsWith("prompts/") ? subpath : `src/${subpath}`,
              )
            : path.join(root, "src/index.ts");
      return build.resolve(target, { resolveDir: cwd, kind: args.kind });
    });
    build.onLoad({ filter: /\.ts$/ }, (args) => {
      if (!args.path.startsWith(source)) return;
      let contents = readFileSync(args.path, "utf8");
      // Import the pure parts only. The original hooks also import OpenCode
      // runtime paths, global logging and a filesystem-based state store.
      const filename = args.path.replaceAll("\\", "/");
      // Keep only the modules used by the pinned consumers of these barrels.
      // In particular, DSH never loads the OpenCode JSONC parser or migrations.
      if (filename.endsWith("/utils/src/index.ts")) {
        contents = [
          "record-type-guard",
          "frontmatter",
          "contains-path",
          "shell-command-escape",
          "logger",
          "logging/logger",
        ]
          .map((file) => 'export * from "./' + file + '"')
          .join("\n");
      }
      if (filename.endsWith("/model-core/src/index.ts")) {
        contents = [
          "model-family-detectors",
          "model-normalization",
          "model-requirements",
          "provider-model-id-transform",
          "model-family-matchers",
        ]
          .map((file) => 'export * from "./' + file + '"')
          .join("\n");
      }
      if (filename.endsWith("/agents/native-model-prompt.ts")) {
        const from = contents.indexOf("const catalog = new Map");
        const to = contents.indexOf(
          "export function resolveNativePromptModel(",
        );
        if (from < 0 || to <= from)
          throw Error("Unexpected model catalog revision");
        contents =
          contents.slice(0, from) +
          "const catalog = new Map(" +
          JSON.stringify(promptAliases()) +
          ");\n" +
          contents.slice(to);
      }
      if (filename.endsWith("/lsp-core/src/tools/definitions.ts")) {
        const cut = contents
          .replaceAll("\r\n", "\n")
          .lastIndexOf('  {\n    name: "install_decision"');
        if (cut < 0 || !contents.trimEnd().endsWith("]"))
          throw Error("Unexpected LSP tools");
        contents =
          contents.replaceAll("\r\n", "\n").slice(0, cut) +
          '].filter(tool => process.env.DSH_OMO_LSP_READONLY !== "1" || !["format","rename"].includes(tool.name))';
      }
      // Never load Codex configuration from the user home or workspace.
      if (filename.endsWith("/lsp-core/src/request-context.ts")) {
        const start = contents.indexOf("  const home = input.homeDir");
        const end = contents.indexOf("\n}", start);
        if (start < 0 || end < 0) throw Error("Unexpected LSP context");
        contents =
          contents.slice(0, start) +
          '  return { cwd, projectConfigPaths: [], userConfigPath: "", installDecisionsPath: "", capabilities: { installDecisionTool: false } }' +
          contents.slice(end);
      }
      // Keep the upstream edit predicate and time window, without OpenCode's
      // binary downloader, runtime cache, or global session map.
      if (filename.endsWith("/hooks/comment-checker/cli-runner.ts")) {
        const start = contents.indexOf("const DEDUP_WINDOW_MS =");
        const end = contents.indexOf("async function withCommentCheckerLock");
        if (start < 0 || end <= start)
          throw Error("Unexpected comment checker source");
        contents =
          "export " +
          contents
            .slice(start, end)
            .replace(
              "function hasNewCommentsOnly(",
              "export function hasNewCommentsOnly(",
            );
      }
      // Retain the exact target calculation without the OpenCode storage
      // backends. DSH owns output replacement, pricing and retry delivery.
      if (
        filename.endsWith(
          "/anthropic-context-window-limit-recovery/target-token-truncation.ts",
        )
      ) {
        const start = contents.indexOf(
          "function calculateTargetBytesToRemove(",
        );
        const end = contents.indexOf(
          "export async function truncateUntilTargetTokens(",
        );
        if (start < 0 || end <= start)
          throw Error("Unexpected truncation target source");
        contents = "export " + contents.slice(start, end);
      }
      if (
        filename.endsWith("/anthropic-context-window-limit-recovery/parser.ts")
      ) {
        contents = contents.replace(
          '"@oh-my-opencode/utils"',
          '"@oh-my-opencode/utils/record-type-guard"',
        );
      }
      // Keep OmO's timeout decision branches. The DSH host supplies snapshots
      // and revalidates the run before cancellation. It owns actual I/O.
      if (filename.endsWith("/background-agent/task-poller.ts")) {
        const first = contents.indexOf("const TERMINAL_TASK_STATUSES");
        const interrupt = contents.indexOf(
          "async function interruptStaleTask(",
        );
        const check = contents.indexOf(
          "export async function checkAndInterruptStaleTasks(",
        );
        if (first < 0 || interrupt <= first || check <= interrupt)
          throw Error("Unexpected task poller revision");
        contents = [
          'import {DEFAULT_MESSAGE_STALENESS_TIMEOUT_MS,DEFAULT_SESSION_GONE_TIMEOUT_MS,DEFAULT_STALE_TIMEOUT_MS,MIN_RUNTIME_BEFORE_STALE_MS,TERMINAL_TASK_TTL_MS,TASK_TTL_MS} from "./constants"',
          'import {MIN_SESSION_GONE_POLLS} from "./session-existence"',
          'import {isActiveSessionStatus} from "./session-status-classifier"',
          'import {refreshTaskActivityFromSession} from "./task-activity-refresh"',
          "const removeTaskToastTracking=()=>{}",
          "const checkSessionExistence=(bridge,id)=>bridge.exists(id)",
          "const interruptStaleTask=async ({task,timeoutConfigKey,reason,staleMinutes,errorSuffix,client})=>client.expired(task,timeoutConfigKey,reason,staleMinutes,errorSuffix)",
          contents.slice(first, interrupt),
          contents.slice(check),
        ]
          .join("\n")
          .replaceAll(
            "const now = Date.now()",
            "const now = args.now ?? Date.now()",
          )
          .replace(
            "args.getSessionActivity ?? ((id: string) => getSessionActivityFromClient(client, id, directory))",
            "args.getSessionActivity",
          );
        if (contents.includes("getSessionActivityFromClient"))
          throw Error("Unexpected activity resolver");
      }
      if (filename.endsWith("/background-agent/session-existence.ts")) {
        const declaration = contents.match(
          /export const MIN_SESSION_GONE_POLLS = \d+/,
        );
        if (!declaration) throw Error("Unexpected gone-session threshold");
        contents = declaration[0];
      }
      if (
        filename.endsWith("/background-agent/session-status-classifier.ts") ||
        filename.endsWith("/background-agent/task-activity-refresh.ts")
      ) {
        contents = contents.replace(
          'import { log } from "../../shared"',
          "const log=()=>{}",
        );
      }
      if (filename.endsWith("/plugin/tool-registry-trimming.ts")) {
        contents = contents.replace(
          'import { log } from "../shared"',
          "const log = () => {}",
        );
      }
      // Keep event aliases and interpolation, without loading a second daemon,
      // a shell process, tmux, the legacy registry or an external bot.
      if (filename.endsWith("/openclaw-core/src/runtime-dispatch.ts")) {
        const start = contents.indexOf("function mapRawEventToOpenClawEvents(");
        const end = contents.indexOf("function normalizePlatform(");
        if (start < 0 || end <= start)
          throw Error("Unexpected OpenClaw event mapping");
        contents = "export " + contents.slice(start, end);
      }
      if (filename.endsWith("/openclaw-core/src/dispatcher.ts")) {
        const start = contents.indexOf(
          "export function interpolateInstruction(",
        );
        const end = contents.indexOf("export function shellEscapeArg(");
        if (start < 0 || end <= start)
          throw Error("Unexpected OpenClaw formatter");
        contents = contents.slice(start, end);
      }
      if (filename.endsWith("/hooks/question-label-truncator/hook.ts")) {
        const start = contents.indexOf("const MAX_LABEL_LENGTH");
        const end = contents.indexOf("function truncateQuestionLabels(");
        if (start < 0 || end < start)
          throw Error("Unexpected question-label-truncator revision");
        contents = contents.slice(start, end) + "\nexport { truncateLabel };";
      }
      if (filename.endsWith("/hooks/team-mode-status-injector/hook.ts")) {
        const marker = contents.match(/^const TEAM_MODE_STATUS_MARKER = .*$/m);
        const start = contents.indexOf("function buildTeamModeStatusContent(");
        const end = contents.indexOf("function createInjectedMessage(");
        if (!marker || start < 0 || end < start)
          throw Error("Unexpected team mode status injector revision");
        contents = marker[0] + "\nexport " + contents.slice(start, end);
      }
      if (filename.endsWith("/hooks/think-mode/switcher.ts")) {
        contents = contents.replace(
          'from "../../shared"',
          'from "../../shared/model-normalization"',
        );
      }
      if (filename.endsWith("/hooks/bash-file-read-guard.ts")) {
        const start = contents.indexOf("const WARNING_MESSAGE");
        const end = contents.indexOf(
          "export function createBashFileReadGuardHook",
        );
        if (start < 0 || end < start)
          throw Error("Unexpected file-read-guard revision");
        contents =
          contents.slice(start, end) +
          "\nexport { isSimpleFileReadCommand, WARNING_MESSAGE };";
      }
      if (filename.endsWith("/hooks/agent-usage-reminder/constants.ts")) {
        const start = contents.indexOf("export const TARGET_TOOLS");
        if (start < 0) throw Error("Unexpected agent-usage-reminder revision");
        contents = contents.slice(start);
      }
      return {
        contents: contents.replace(
          /\s+with\s*\{\s*type:\s*["']text["']\s*\}/g,
          "",
        ),
        loader: "ts",
        resolveDir: path.dirname(args.path),
      };
    });
  },
};

export async function buildUpstream(outputDir = "dist") {
  for (const skill of [
    "debugging",
    "frontend",
    "init-deep",
    "remove-ai-slops",
    "review-work",
    "visual-qa",
    "git",
    "browser",
  ]) {
    const relative = path.join(
      "packages",
      "shared-skills",
      "skills",
      skill,
      "SKILL.md",
    );
    const original = path.join(source, relative);
    const output = path.join(outputDir, "skills", skill, "SKILL.md");
    mkdirSync(path.dirname(output), { recursive: true });
    copyFileSync(original, output);
    if (process.env.OMO_UPSTREAM_SOURCE) {
      const vendor = path.join("src/upstream/vendor", relative);
      mkdirSync(path.dirname(vendor), { recursive: true });
      copyFileSync(original, vendor);
    }
  }
  const lsp = await build({
    entryPoints: [path.join(packages, "lsp-tools-mcp/src/cli.ts")],
    outfile: path.join(outputDir, "omo-lsp.mjs"),
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node22",
    plugins: [resolver],
    metafile: true,
  });
  const result = await build({
    entryPoints: [entry],
    outfile: path.join(outputDir, "upstream.js"),
    bundle: true,
    external: ["zod"],
    format: "esm",
    platform: "node",
    target: "node22",
    nodePaths: [path.join(cwd, "node_modules")],
    plugins: [resolver],
    loader: { ".md": "text" },
    metafile: true,
    banner: {
      js: "/* OmO OpenCode prompt builders, pinned 47bb0e9d. SUL-1.0; see LICENSE.upstream.md. */",
    },
  });
  // Skill Markdown is copied above. The index covers exactly the code and
  // prompt modules consumed by the two upstream bundles.
  const vendor = path.resolve("src/upstream/vendor");
  const sources = [];
  for (const input of Object.keys({
    ...result.metafile.inputs,
    ...lsp.metafile.inputs,
  })) {
    const absolute = path.resolve(input);
    const relative = path.relative(source, absolute);
    if (!relative.startsWith("packages" + path.sep)) continue;
    if (process.env.OMO_UPSTREAM_SOURCE) {
      const destination = path.join(vendor, relative);
      mkdirSync(path.dirname(destination), { recursive: true });
      copyFileSync(absolute, destination);
    }
    sources.push(relative.replaceAll("\\", "/"));
  }
  const index = path.join(vendor, "UPSTREAM_FILES.json");
  sources.sort();
  if (process.env.OMO_UPSTREAM_SOURCE) {
    writeFileSync(index, JSON.stringify(sources, null, 2) + "\n");
  } else if (
    JSON.stringify(JSON.parse(readFileSync(index, "utf8"))) !==
    JSON.stringify(sources)
  ) {
    throw Error(
      "UPSTREAM_FILES.json does not match the bundled source graph. Check the changed imports and regenerate the vendor index.",
    );
  }
}
