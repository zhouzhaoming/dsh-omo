import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
const hooks = registerHooks({
  resolve(spec, context, next) {
    return spec === "@dsh-omo/upstream"
      ? {
          shortCircuit: true,
          url: new URL("../dist/upstream.js", import.meta.url).href,
        }
      : next(spec, context);
  },
});
const { editsFor, CommentChecks } =
  await import("../src/host/comment-checker.ts");
hooks.deregister();
test("the pinned checker compares new comment lines, skips unchanged comments and deletions", () => {
  assert.deepEqual(
    editsFor("edit", {
      file_path: "x.ts",
      old_string: "// old\nx",
      new_string: "// old\ny",
    }),
    [],
  );
  assert.deepEqual(
    editsFor("write", { file_path: "x.ts", content: "// skipped" }),
    [],
  );
  const edits = editsFor("apply_patch", {
    patch:
      "*** Begin Patch\n*** Add File: a.ts\n+// a\n*** Delete File: b.ts\n*** End Patch",
  });
  assert.equal(edits.length, 1);
  assert.equal(edits[0].filePath, "a.ts");
  assert.equal(edits[0].after.trim(), "// a");
});
test("no downstream launch for unapproved CLI paths, cancellation or shutdown", async () => {
  const checks = new CommentChecks();
  let lookups = 0,
    launches = 0;
  const runtime = {
    async resolveExecutable() {
      lookups++;
      return "unknown/command.exe";
    },
    spawn() {
      launches++;
    },
  };
  for (const [config, signal] of [
    [{ enabled: false }, new AbortController().signal],
    [{}, AbortSignal.abort()],
    [{}, new AbortController().signal],
  ]) {
    assert.equal(
      await checks.after(
        runtime,
        config,
        "parent",
        ".",
        "edit",
        {
          file_path: "a.ts",
          old_string: "let a",
          new_string: "// specify\nlet b",
        },
        null,
        signal,
      ),
      undefined,
    );
  }
  assert.ok(lookups <= 1);
  assert.equal(launches, 0);
});
