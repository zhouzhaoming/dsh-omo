import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { nativeToolGuide } from "../src/host/native-tools.ts";
import { presetConfig } from "../src/host/mcp-presets.ts";
import {
  hostShell,
  playwrightCandidates,
  resolvePlaywrightCli,
} from "../src/host/platform.ts";

test("shell guidance follows the platform and tools exposed by DSH", () => {
  assert.equal(hostShell("win32"), "pwsh");
  assert.equal(hostShell("darwin"), "bash");
  assert.equal(hostShell("linux"), "bash");
  for (const shell of ["pwsh", "bash"]) {
    assert.ok(
      nativeToolGuide(["job_output", shell]).includes("DSH " + shell + " "),
    );
  }
  assert.ok(
    nativeToolGuide(["job_output", "bash", "pwsh"]).includes(
      "DSH " + hostShell() + " ",
    ),
  );
  assert.doesNotMatch(nativeToolGuide(["job_output"]), /run_in_background/);
});

test("global npm lookup respects Windows, NVM, Homebrew and Unix prefixes", () => {
  const win = playwrightCandidates(
    "win32",
    { APPDATA: "C:/名 字", npm_config_prefix: "relative" },
    "C:/home",
    "C:/node/node.exe",
  );
  assert.deepEqual(
    win.map((p) => p.replaceAll("\\", "/")),
    [
      "C:/名 字/npm/node_modules/@playwright/mcp/cli.js",
      "C:/node/node_modules/@playwright/mcp/cli.js",
    ],
  );
  const suffix = "/lib/node_modules/@playwright/mcp/cli.js";
  const mac = playwrightCandidates(
    "darwin",
    { NVM_BIN: "/nvm/bin" },
    "/Users/me",
    "/nvm/bin/node",
  );
  assert.equal(mac[0], "/nvm" + suffix);
  assert.equal(mac.length, new Set(mac).size);
  for (const prefix of ["/opt/homebrew", "/usr/local", "/Users/me/.npm-global"])
    assert.ok(mac.includes(prefix + suffix));
  const linux = playwrightCandidates(
    "linux",
    { NPM_CONFIG_PREFIX: "/custom", PATH: ".:/tmp/untrusted" },
    "/home/me",
    "/usr/bin/node",
  );
  assert.equal(linux[0], "/custom" + suffix);
  assert.ok(linux.includes("/home/me/.local" + suffix));
  assert.ok(linux.includes("/usr" + suffix));
  assert.ok(
    !linux.some((p) => p.includes("homebrew") || p.includes("untrusted")),
  );
});

test("an explicit Playwright CLI must be an existing absolute file and stays a single argument", (t) => {
  const root = mkdtempSync(join(tmpdir(), "omo 模拟 "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cli = join(root, "cli.js");
  for (const invalid of [root, cli, "package.json"])
    assert.equal(resolvePlaywrightCli(invalid), undefined);
  writeFileSync(cli, "");
  const config = presetConfig("playwright", { playwrightMcpCli: cli }, root);
  assert.equal(config.command, process.execPath);
  assert.deepEqual(config.args, [cli, "--isolated"]);
  assert.equal(config.cwd, root);
});
test("the bundled LSP starts over stdio without a platform-specific launcher", () => {
  const request = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "qa", version: "1" },
    },
  };
  const cli = fileURLToPath(new URL("../dist/omo-lsp.mjs", import.meta.url));
  const stdout = execFileSync(process.execPath, [cli, "mcp"], {
    input: JSON.stringify(request) + "\n",
    encoding: "utf8",
    timeout: 10000,
    windowsHide: true,
  });
  const reply = JSON.parse(stdout);
  assert.equal(reply.id, request.id);
  assert.equal(reply.result.serverInfo.name, "lsp");
  assert.ok(reply.result.capabilities.tools);
});
