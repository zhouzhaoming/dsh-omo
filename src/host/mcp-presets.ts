import { existsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Settings } from "../config.ts";

const presetNames = [
  "websearch",
  "context7",
  "grep_app",
  "lsp",
  "playwright",
] as const;
type Preset = (typeof presetNames)[number];
export function availablePresets(
  s: Settings,
  readOnly: boolean,
  browser: boolean,
) {
  return presetNames.filter(
    (n) =>
      !s.disabledMcps?.includes(n) &&
      (n !== "playwright" ||
        (browser &&
          !readOnly &&
          (s.browserProvider ?? "playwright") === "playwright")),
  );
}
// The model supplies a name only. URLs, executable arguments and credential
// references come from the pinned upstream or from the trusted DSH profile.
export function presetConfig(
  name: Preset,
  s: Settings,
  cwd: string,
  credentialConfigured = false,
) {
  const base = {
    serverName: name,
    startupTimeoutMs: 12000,
    failOnStartupError: true,
    reconnect: { enabled: false },
  };
  const remote = (url: string, credential?: string) => ({
    ...base,
    transport: "streamable-http",
    url,
    expandTemplates: true,
    headers: credential
      ? { Authorization: "Bearer $" + "{credential:" + credential + "}" }
      : {},
  });
  switch (name) {
    case "websearch":
      if (s.websearch?.provider === "tavily") {
        if (!credentialConfigured)
          throw Error(
            "Tavily 需要 TAVILY_API_KEY，或在 DSH 中配置 websearch 服务。",
          );
        return remote("https://mcp.tavily.com/mcp/", "TAVILY_API_KEY");
      }
      return remote(
        "https://mcp.exa.ai/mcp?tools=web_search_exa",
        credentialConfigured ? "EXA_API_KEY" : undefined,
      );
    case "context7": {
      return remote(
        "https://mcp.context7.com/mcp",
        credentialConfigured ? "CONTEXT7_API_KEY" : undefined,
      );
    }
    case "grep_app":
      return remote("https://mcp.grep.app");
    case "lsp":
    case "playwright": {
      if (!cwd || !isAbsolute(cwd)) throw Error("请选择 DSH 本地工作区。");
      const cli =
        name === "lsp"
          ? fileURLToPath(new URL("./omo-lsp.mjs", import.meta.url))
          : s.playwrightMcpCli ||
            (process.env.APPDATA &&
              join(
                process.env.APPDATA,
                "npm/node_modules/@playwright/mcp/cli.js",
              ));
      if (!cli || !isAbsolute(cli) || !existsSync(cli))
        throw Error(
          name === "lsp"
            ? "缺少随包 LSP，请重新安装 OMO。"
            : "缺少 Playwright MCP。请在 DSH 配置 playwright 服务，或设置 playwrightMcpCli 为已安装的 @playwright/mcp/cli.js 绝对路径。",
        );
      return {
        ...base,
        transport: "stdio",
        command: process.execPath,
        args: [
          cli,
          ...(name === "lsp"
            ? ["mcp"]
            : (s.playwrightMcpArgs ?? ["--isolated"])),
        ],
        cwd,
        env: { ELECTRON_RUN_AS_NODE: "1" },
      };
    }
  }
}

interface Options {
  credential: (ref: string) => Promise<boolean>;
  settings: () => Settings;
  names: () => string[];
  workspace: () => string;
  manager: () =>
    | {
        list(): {
          name: string;
          configured: boolean;
          status: { state: string };
        }[];
      }
    | undefined;
  current: () => boolean;
  allowed: () => Preset[];
  start: (
    config: ReturnType<typeof presetConfig>,
  ) => Promise<{ await(): Promise<unknown>; dispose(): Promise<unknown> }>;
}
// Only fibers created here belong to this conversation. A configured native
// server (even disabled) always wins. Never replace a user's server on error.
export function presetScope(o: Options) {
  const running = new Map<Preset, Promise<string>>();
  const owned = new Set<Awaited<ReturnType<Options["start"]>>>();
  let closed = false;
  const check = (n: Preset, signal: AbortSignal) => {
    signal.throwIfAborted();
    if (closed || !o.current() || !o.allowed().includes(n))
      throw Error("OMO MCP 已停用或当前角色无权加载。");
  };
  const names = (n: Preset) =>
    o.names().filter((k) => k.startsWith("mcp__" + n + "__"));
  async function connect(n: Preset, signal: AbortSignal) {
    const present = names(n);
    const row = o
      .manager()
      ?.list()
      .find((v) => v.name === n && v.configured);
    if (row || present.length) {
      if (!present.length)
        throw Error(
          "DSH 中的 " +
            n +
            " 未提供当前角色可用的工具，状态 " +
            row?.status.state +
            "。请检查服务和权限。",
        );
      return present.join(", ");
    }
    const settings = o.settings();
    const ref =
      n === "context7"
        ? "CONTEXT7_API_KEY"
        : n === "websearch"
          ? settings.websearch?.provider === "tavily"
            ? "TAVILY_API_KEY"
            : "EXA_API_KEY"
          : undefined;
    const configured = ref ? await o.credential(ref) : false;
    check(n, signal);
    const config = presetConfig(n, settings, o.workspace(), configured);
    let fiber;
    try {
      fiber = await o.start(config);
      owned.add(fiber);
      check(n, signal);
      await fiber.await();
      check(n, signal);
      const tools = names(n);
      if (!tools.length) throw Error("empty catalog");
      return tools.join(", ");
    } catch {
      if (fiber && owned.delete(fiber)) await fiber.dispose().catch(() => {});
      signal.throwIfAborted();
      throw Error(
        "DSH 未能加载 " + n + "。请检查原生 MCP 支持、网络、凭据或本机依赖。",
      );
    }
  }
  return {
    async load(n: string, signal: AbortSignal) {
      const key = presetNames.find((k) => k === n);
      if (!key) throw Error("未知 OMO MCP 服务。");
      check(key, signal);
      let wait = running.get(key);
      if (!wait) {
        wait = connect(key, signal).finally(() => running.delete(key));
        running.set(key, wait);
      }
      const result = await wait;
      check(key, signal);
      return result;
    },
    dispose() {
      closed = true;
      for (const fiber of owned) void fiber.dispose().catch(() => {});
      owned.clear();
    },
  };
}
