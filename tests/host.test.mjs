import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { ReadPermissions } from "../src/host/files.ts";
import { parsePlanChecklist, parsePlanRequest } from "../dist/upstream.js";
test("plan parsing uses the pinned open, blocked, completed and final verification rows", () => {
  const plan = [
    "## TODOs",
    "- [x] 1. First",
    "- [~] 2. Blocked",
    "~~~",
    "- [ ] 3. Example",
    "~~~",
    "## Final Verification Wave",
    "- [ ] F1. Verify",
  ].join("\n");
  const status = parsePlanChecklist(plan);
  assert.deepEqual(status, {
    total: 3,
    completed: 1,
    remaining: 1,
    nextTaskLabel: "F1. Verify",
  });
  const req = parsePlanRequest(
    '<user-request>"my plan" --light</user-request>',
  );
  assert.equal(req.planName, "my plan");
  assert.ok(req.light);
});
test("file overwrite permission expires after a write, a change, or a role switch", () => {
  const root = mkdtempSync(join(tmpdir(), "dsh-omo-version-"));
  try {
    const guard = new ReadPermissions();
    const path = join(root, "existing.txt");
    assert.equal(guard.check(root, path), undefined);
    writeFileSync(path, "v1");
    assert.ok(guard.check(root, path));
    guard.read(root, path);
    assert.equal(guard.check(root, "existing.txt"), undefined);
    assert.ok(guard.check(root, path));
    guard.read(root, path);
    writeFileSync(path, "changed externally");
    assert.ok(guard.check(root, path));
    guard.read(root, path);
    assert.ok(new ReadPermissions().check(root, path));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expansions } from "../src/host/keywords.ts";
import {
  canDelegate,
  canRead,
  checkPlanningWrite,
  isNativeSpawn,
} from "../src/host/policy.ts";
import {
  categoryIds,
  roleIds,
  resolveDelegation,
  validId,
} from "../src/config.ts";
import { Config } from "../src/host/schema.ts";
import {
  detectKeywordsWithType,
  resolveAllowedFile,
  rolePrompt,
} from "../dist/upstream.js";
import { tasks, starter } from "./benchmark/tasks.mjs";

const settings = {
  roles: {},
  categories: {},
  keywords: ["ulw", "ultrawork"],
  auto: false,
  goal: false,
};
function types(input, override = {}, stopped = false) {
  return expansions(
    input,
    { ...settings, ...override },
    "sisyphus",
    "deepseek-v4-flash",
    stopped,
    detectKeywordsWithType,
  ).map((x) => x.type);
}
test("ULW recognizes punctuation and ignores source code, commands, ordinary text and skill names", () => {
  for (const s of ["ulw，继续", "ultrawork!", "ULW, fix", "请帮我ulw完成"])
    assert.deepEqual(types(s), ["ultrawork"]);
  for (const s of [
    "please review",
    "`ulw`",
    "ulw-plan",
    "/foo ulw",
    "xulw",
    "```js\nulw\n```",
  ])
    assert.deepEqual(types(s), []);
});
test("custom words are literal; stopped auto mode only starts after an explicit trigger", () => {
  assert.deepEqual(types("a+b，一起完成", { keywords: ["a+b"] }), [
    "ultrawork",
  ]);
  assert.deepEqual(types("aaaab", { keywords: ["a+b"] }), []);
  assert.deepEqual(types("ulw", { keywords: [] }), []);
  assert.deepEqual(types("普通输入", { auto: true }), ["ultrawork"]);
  assert.deepEqual(types("普通输入", { auto: true }, true), []);
  assert.deepEqual(types("ulw", { auto: true }, true), ["ultrawork"]);
  assert.deepEqual(types("hpp ulw"), ["hyperplan-ultrawork"]);
  assert.deepEqual(types("ulw", { disabledHooks: ["keyword-detector"] }), []);
});
test("delegated and read-only roles do not create uncontrolled children", () => {
  for (const id of [
    "oracle",
    "librarian",
    "metis",
    "momus",
    "explore",
    "multimodal-looker",
    "sisyphus-junior",
    "off",
  ])
    assert.equal(canDelegate(id), false);
  assert.equal(canDelegate("sisyphus"), true);
  assert.equal(canDelegate("custom", true), false);
  for (const t of [
    "subagent",
    "subagent_fork",
    "subagent_spawn",
    "subagent_acp",
  ])
    assert.equal(isNativeSpawn(t), true);
  for (const t of [
    "pwsh",
    "write",
    "edit",
    "apply_patch",
    "cua_run_code",
    "run_code",
    "send_message",
  ])
    assert.equal(canRead(t), false);
});
test("Prometheus confines write, rename, move and patch paths to planning markdown", () => {
  const cwd = mkdtempSync(join(tmpdir(), "omo-policy-"));
  try {
    mkdirSync(join(cwd, ".omo"));
    const check = (name, args) =>
      checkPlanningWrite(name, args, cwd, resolveAllowedFile);
    assert.equal(check("write", { path: ".omo/plans/a.md" }), undefined);
    assert.ok(check("write", { path: "x.md" }));
    assert.ok(check("edit", { path: ".omo/../x.md" }));
    assert.ok(check("edit", { path: ".omo/plan.md", rename: "file.ts" }));
    assert.ok(
      check("apply_patch", {
        input:
          "*** Begin Patch\n*** Update File: .omo/a.md\n*** Move to: bad.md\n*** End Patch",
      }),
    );
    assert.ok(check("pwsh", {}));
    assert.equal(check("read", { path: "src/index.ts" }), undefined);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
test("native settings schema rejects malformed assignments", () => {
  assert.throws(() =>
    Config({ roles: { oracle: { model: { provider: "p" } } } }),
  );
  assert.throws(() => Config({ defaultRole: "oracle" }));
  assert.throws(() =>
    Config({ roles: { oracle: { model: { provider: "", model: "" } } } }),
  );
});
test("custom ids and disabled categories are checked on every route", () => {
  for (const id of [
    "constructor",
    "__proto__",
    "lead",
    "off",
    "A",
    "1",
    "a".repeat(33),
  ])
    assert.equal(validId(id), false);
  assert.throws(() =>
    resolveDelegation(
      { ...settings, categories: { quick: { disabled: true } } },
      undefined,
      "quick",
    ),
  );
  assert.throws(() =>
    resolveDelegation(
      { ...settings, roles: { "sisyphus-junior": { disabled: true } } },
      undefined,
      "quick",
    ),
  );
  assert.equal(roleIds(settings).length, 11);
  assert.equal(categoryIds(settings).length, 8);
  assert.equal(
    rolePrompt("sisyphus-junior", "test/m", [], [], [], [], "ONLY_ONCE").split(
      "ONLY_ONCE",
    ).length,
    2,
  );
});
test("benchmark pairs use independent, identical starter data and runnable JavaScript", () => {
  for (const t of tasks) {
    const a = starter(t),
      b = starter(t);
    assert.deepEqual(a, b);
    assert.notEqual(a, b);
    assert.ok(a["TASK.md"].length > 200);
    assert.ok(a["solution.mjs"].includes(t.signature));
  }
});
