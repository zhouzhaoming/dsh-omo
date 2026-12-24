import { statSync } from "node:fs";
import { homedir } from "node:os";
import { posix, win32 } from "node:path";

export function hostShell(platform: NodeJS.Platform = process.platform) {
  return platform === "win32" ? "pwsh" : "bash";
}

// Resolve global npm installations only. Neither the current project nor
// a relative PATH entry may provide an executable to the MCP launcher.
export function playwrightCandidates(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
  home: string,
  executable: string,
) {
  const windows = platform === "win32";
  const path = windows ? win32 : posix;
  const prefixes = [env.npm_config_prefix, env.NPM_CONFIG_PREFIX];
  if (windows) {
    if (env.APPDATA) prefixes.push(path.join(env.APPDATA, "npm"));
  } else {
    if (env.NVM_BIN && path.basename(env.NVM_BIN) === "bin")
      prefixes.push(path.dirname(env.NVM_BIN));
    prefixes.push(path.join(home, ".npm-global"), path.join(home, ".local"));
    if (platform === "darwin") prefixes.push("/opt/homebrew");
    prefixes.push("/usr/local", "/usr");
  }
  if (path.basename(executable) === (windows ? "node.exe" : "node")) {
    const bin = path.dirname(executable);
    prefixes.push(windows ? bin : path.dirname(bin));
  }
  const candidates = new Set<string>();
  for (const prefix of prefixes) {
    if (!prefix || !path.isAbsolute(prefix)) continue;
    if (windows && !/^[a-z]:[\\/]/i.test(prefix)) continue;
    candidates.add(
      path.join(
        prefix,
        windows ? "" : "lib",
        "node_modules",
        "@playwright",
        "mcp",
        "cli.js",
      ),
    );
  }
  return [...candidates];
}

export function resolvePlaywrightCli(configured?: string) {
  const paths = configured
    ? [configured]
    : playwrightCandidates(
        process.platform,
        process.env,
        homedir(),
        process.execPath,
      );
  return paths.find((file) => {
    if (!(process.platform === "win32" ? win32 : posix).isAbsolute(file))
      return false;
    try {
      return statSync(file).isFile();
    } catch {
      return false;
    }
  });
}
