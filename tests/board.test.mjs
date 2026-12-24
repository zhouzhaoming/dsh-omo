import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
// These checks exercise failure paths without an installed DSH backend. The
// separate board suite runs the actual host and the unmodified packaged code.
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@deepseek-ai/dsh-storage-domain")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const defineDomain=x=>x,domainTable=x=>x",
      };
    return next(spec, ctx);
  },
});
const { extendBoardTool } = await import("../src/host/board.ts");
hooks.deregister();
const exec = { agent: { id: "root" }, signal: new AbortController().signal };
const board = {
  isEnabled: () => true,
  listTasks: () => [],
  getTask: () => ({ subject: "current", blockedBy: ["a"] }),
};
const row = {
  id: "task-1",
  status: "pending",
  subject: "current",
  revision: 2,
  blockedBy: [],
};
function tool(name, execute, table = {}, service = board) {
  return extendBoardTool(
    {
      name: "team_task_" + name,
      description: "native",
      parameters: {
        properties: { subject: { type: "string" } },
        required: ["subject", "description"],
      },
      output: {
        schema: { properties: { tasks: { items: { properties: {} } } } },
      },
      execute,
    },
    table,
    service,
    (a) => a,
  );
}
test("filter before paging across native page boundaries, preserving the caller's filters", async () => {
  const items = Array.from({ length: 205 }, (_, i) => ({
    ...row,
    id: String(i),
    status: i % 2 ? "completed" : "pending",
  }));
  const calls = [];
  const list = tool(
    "list",
    async (args) => {
      calls.push(args.cursor);
      assert.equal(args.owner, "lead");
      return {
        tasks: items.slice(args.cursor, args.cursor + args.limit),
        ...(args.cursor + args.limit < items.length
          ? { nextCursor: args.cursor + args.limit }
          : {}),
      };
    },
    { get: () => undefined },
  );
  const page = await list.execute(
    { owner: "lead", cursor: 99, limit: 2 },
    exec,
  );
  assert.deepEqual(calls, [0, 100, 200]);
  assert.deepEqual(
    page.tasks.map((t) => t.id),
    ["198", "200"],
  );
  assert.equal(page.nextCursor, 101);
  await assert.rejects(list.execute({ cursor: -1 }, exec), /cursor/);
  await assert.rejects(list.execute({ limit: 101 }, exec), /cursor/);
});
test("partial host writes report the committed task ID and never retry creation", async () => {
  let creates = 0;
  const create = tool(
    "create",
    async (args) => {
      creates++;
      assert.deepEqual(args, { subject: "Title", description: "Title" });
      return row;
    },
    {
      put: async () => {
        throw Error("I/O");
      },
    },
  );
  assert.deepEqual(create.parameters.required, ["subject"]);
  await assert.rejects(
    create.execute({ subject: "Title", metadata: { v: 1 } }, exec),
    /already recorded task-1/,
  );
  assert.equal(creates, 1);
});
test("annotation edits use the current domain value after native authorization", async () => {
  let fields = { metadata: { gone: true, nested: { n: 5 } }, blocks: ["a"] };
  const update = tool(
    "update",
    async (args) => {
      assert.deepEqual(args, {
        task_id: "task-1",
        action: "edit",
        expected_revision: 1,
        subject: "current",
      });
      return row;
    },
    {
      get: () => fields,
      update: async (k, fn) => {
        assert.equal(k, '["root","task-1"]');
        fields = fn({ ...fields, metadata: { ...fields.metadata, remote: 2 } });
      },
    },
  );
  const result = await update.execute(
    {
      task_id: "task-1",
      action: "edit",
      expected_revision: 1,
      metadata: { gone: null, added: 1 },
      add_blocks: ["a", "b"],
    },
    exec,
  );
  assert.deepEqual(result.metadata, { nested: { n: 5 }, remote: 2, added: 1 });
  assert.deepEqual(result.blocks, ["a", "b"]);
});
test("board and dependency errors stop before mutation", async () => {
  const fail = () => assert.fail("must not mutate");
  await assert.rejects(
    tool("get", fail, {}, { isEnabled: () => false }).execute(
      { task_id: "unknown" },
      exec,
    ),
    /not active/,
  );
  await assert.rejects(
    tool("update", fail).execute(
      { action: "set_dependencies", add_blocked_by: ["a"], blocked_by: [] },
      exec,
    ),
    /alone/,
  );
  await assert.rejects(
    tool("update", fail).execute({ action: "claim", metadata: { x: 1 } }, exec),
    /edit action/,
  );
  await assert.rejects(
    tool("list", async () => ({ tasks: [], nextCursor: 0 })).execute({}, exec),
    /did not advance/,
  );
});
