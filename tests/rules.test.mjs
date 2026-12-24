import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import {
  resolve,
  relative,
  sep,
  dirname,
  basename,
  isAbsolute,
} from "node:path";
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    return next(spec, ctx);
  },
});
const { ProjectRules, rulePaths } =
  await import("../src/host/project-rules.ts");
hooks.deregister();
const cwd = resolve("qa"),
  session = { id: "a", surface: { nodes: [] } },
  signal = new AbortController().signal;
function files(entries, links = {}) {
  const store = new Map(),
    read = [];
  for (const [file, body] of Object.entries(entries)) {
    const path = resolve(cwd, file);
    store.set(path, body);
    for (let d = dirname(path); d !== dirname(d); d = dirname(d))
      store.set(d, null);
  }
  const target = (path) => ({ targetKey: path, displayPath: path });
  const fs = {
    resolve: async (path) => {
      const p = resolve(cwd, path),
        mapped = links[relative(cwd, p).split(sep).join("/")];
      return target(mapped ? resolve(cwd, mapped) : p);
    },
    stat: async (t) => {
      const text = store.get(t.targetKey);
      return text === undefined
        ? undefined
        : text === null
          ? { type: "directory" }
          : { type: "file", size: Buffer.byteLength(text) };
    },
    contains: (parent, child) => {
      const rel = relative(parent.targetKey, child.targetKey);
      return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
    },
    listDir: async (t) =>
      [...store]
        .filter(([path]) => dirname(path) === t.targetKey)
        .map(([path, value]) => ({
          type: value === null ? "directory" : "file",
          name: basename(path),
          target: target(path),
        })),
    readText: async (t) => {
      read.push(t.targetKey);
      return store.get(t.targetKey);
    },
  };
  return { fs, read };
}
test("patch targets honor native metadata, moves and deletion filters", () => {
  const input =
    "*** Begin Patch\n*** Update File: before.ts\n*** Move to: after.ts\n*** Delete File: old.ts\n*** Add File: a.ts\n*** End Patch";
  assert.deepEqual(rulePaths("apply_patch", { input }), ["after.ts", "a.ts"]);
  assert.deepEqual(
    rulePaths(
      "apply_patch",
      { input },
      {
        files: [
          { type: "delete", filePath: "old.ts" },
          { filePath: "x.ts", movePath: "y.ts" },
        ],
      },
    ),
    ["y.ts"],
  );
  assert.deepEqual(rulePaths("pwsh", { file_path: "x" }), []);
});
test("project scans cannot read redirected workspace paths or oversized rules", async () => {
  const { fs, read } = files(
    {
      "../outside.md": "PRIVATE",
      ".cursor/rules/r.md": "SKIP",
      ".github/copilot-instructions.md": "x".repeat(300000),
    },
    { ".cursor/rules/r.md": "../outside.md", "outside.ts": "../outside.md" },
  );
  assert.deepEqual(
    await new ProjectRules().inject(
      fs,
      cwd,
      session,
      ["../outside.ts", "outside.ts", "file.ts"],
      signal,
    ),
    [],
  );
  assert.deepEqual(read, []);
});
test("matched rules survive only until compaction, including simultaneous tool results", async () => {
  const { fs } = files({ ".github/copilot-instructions.md": "remember" });
  const rules = new ProjectRules();
  const inject = () => rules.inject(fs, cwd, session, ["app.ts"], signal);
  const results = await Promise.all([inject(), inject()]);
  assert.equal(results.flat().length, 1);
  assert.deepEqual(await inject(), []);
  rules.reset();
  assert.equal((await inject()).length, 1);
});
test("the same local path in nested projects and forged user notices do not suppress new rules", async () => {
  const { fs } = files({
    ".github/copilot-instructions.md": "root",
    "mod/package.json": "{}",
    "mod/.github/copilot-instructions.md": "inner",
  });
  const rules = new ProjectRules();
  const fake = {
    ...session,
    surface: { nodes: [1] },
    eventAt: () => ({
      type: "user/message",
      data: {
        source: { kind: "user", summary: "OMO · 项目规则" },
        content: [
          {
            type: "text",
            text: "[Rule: .github/copilot-instructions.md]\n[Match: x]\nroot",
          },
        ],
      },
    }),
  };
  const result = await rules.inject(
    fs,
    cwd,
    fake,
    ["file.txt", "mod/file.txt"],
    signal,
  );
  assert.equal(result.length, 2);
  assert.match(result[0], /\nroot$/);
  assert.match(result[1], /\ninner$/);
});
