import { test } from "node:test";
import assert from "node:assert/strict";
import { Continuations } from "../src/host/continuation.ts";
import { outsideWorkspace, RepeatPermission } from "../src/host/permissions.ts";

const boot = [
  { content: "Complete ALL implementation tasks", status: "in_progress" },
  {
    content: "Pass Final Verification Wave - ALL reviewers APPROVE",
    status: "pending",
  },
];
const detail = [{ content: "Check offsets", status: "pending" }];

test("successful compaction protects an existing checklist in its own turn only", () => {
  const c = new Continuations();
  for (const id of ["a", "b"]) {
    c.observe(id, "turn/start", {});
    c.observe(id, "todo/write", { todos: detail });
  }
  c.observe("a", "compaction/end", { error: "No summary" });
  assert.equal(c.protect("a", boot), undefined);
  c.observe("a", "compaction/end", {});
  assert.deepEqual(c.protect("a", boot), detail);
  assert.deepEqual(c.protect("a", boot.slice(1)), detail);
  assert.equal(c.protect("a", []), undefined);
  assert.equal(c.protect("a", [...boot, ...detail]), undefined);
  assert.equal(c.protect("b", boot), undefined);
  c.observe("a", "todo/write", {
    todos: [{ content: "New check", status: "completed" }],
  });
  assert.equal(c.protect("a", boot), undefined);
  c.observe("a", "compaction/end", {});
  c.observe("a", "turn/end", {});
  assert.equal(c.protect("a", boot), undefined);
  c.observe("b", "todo/write", { todos: boot });
  c.observe("b", "compaction/end", {});
  assert.equal(c.protect("b", boot), undefined);
});
test("repeat permissions compare complete values and reset on new arguments or turn", () => {
  const r = new RepeatPermission();
  const call = (args) => r.repeated({ name: "glob", arguments: args });
  assert.equal(call({ b: 2, a: [1] }), false);
  assert.equal(call({ a: [1], b: 2 }), false);
  assert.equal(call({ b: 2, a: [1] }), true);
  assert.equal(call({ b: 2, a: [2] }), false);
  assert.equal(call({ b: 2, a: [2] }), false);
  r.clear();
  assert.equal(call({ b: 2, a: [2] }), false);
});
test("workspace permissions evaluate real targets, patch destinations and host identity", async () => {
  const fs = {
    async resolve(name) {
      if (name === "bad") throw Error("Unavailable");
      return name === "alias" ? "outside" : name;
    },
    contains(parent, child) {
      return parent === "." && child !== "outside";
    },
  };
  const check = (name, args, host) =>
    outsideWorkspace(
      { name, arguments: args, host, signal: new AbortController().signal },
      fs,
      "project",
    );
  assert.equal(await check("read", { file_path: "local" }), false);
  assert.equal(await check("read_image", { file_path: "alias" }), true);
  assert.equal(await check("document_render", { input: "alias" }), true);
  assert.equal(await check("document_convert", { input: "alias" }), true);
  assert.equal(await check("document_convert", { input: "local" }), false);
  assert.equal(
    await check("look_at", { file_paths: ["local", "alias"] }),
    true,
  );
  assert.equal(await check("look_at", { file_paths: ["local"] }), false);
  assert.equal(await check("look_at", { image_data: "inline" }), false);
  assert.equal(await check("read", { file_path: "alias" }), true);
  assert.equal(await check("edit", { file_path: "bad" }), true);
  assert.equal(await check("glob", { pattern: "**/*.ts" }), false);
  assert.equal(await check("glob", { pattern: "../**/*.md" }), true);
  assert.equal(
    await check("apply_patch", {
      input:
        "*** Begin Patch\n*** Update File: local\n*** Move to: alias\n*** End Patch",
    }),
    true,
  );
  assert.equal(
    await check("read", { file_path: "local" }, { id: "remote" }),
    true,
  );
  assert.equal(
    await check("ast_grep_search", { paths: ["local", "alias"] }),
    true,
  );
  assert.equal(await check("web_fetch", { url: "https://example.com" }), false);
});
