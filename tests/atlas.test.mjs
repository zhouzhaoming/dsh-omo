import test from "node:test";
import assert from "node:assert/strict";
import {
  approvedPlan,
  planContext,
  planIndex,
} from "../src/host/native-plan.ts";
import {
  agentMetadata,
  builtinCommands,
  builtinSkills,
  rolePrompt,
} from "../dist/upstream.js";

const active = { seq: 1, type: "plan/mode", data: { active: true } };
const off = { seq: 4, type: "plan/mode", data: { active: false } };
const plan = "# 更新任务\n\n检查原生委派，保留用户设置。";
const call = {
  seq: 2,
  type: "tool/call",
  data: {
    name: "exit_plan_mode",
    callId: "call-id",
    arguments: JSON.stringify({ plan }),
  },
};
const content = [
  {
    type: "text",
    text: "Plan approved — plan mode exited; carry out the plan starting with your next step.",
  },
];
const message = {
  role: "tool",
  toolCallId: "call-id",
  isError: false,
  content,
};
const result = {
  seq: 3,
  type: "tool/result",
  sourceEventSeqs: [2],
  data: { message },
};
const initial = planIndex.init({}, 0);
const fold = (...events) => events.reduce(planIndex.apply, initial);
const session = [active, call, result, off];

test("Atlas indexes only the approved native invocation and replays it after a cold restart", () => {
  const reviewed = fold(active, call, result);
  assert.equal(approvedPlan(reviewed), undefined);
  assert.equal(approvedPlan(reviewed, true).id, "call-id");
  const cached = planIndex.stateSchema.parse(
    JSON.parse(JSON.stringify(reviewed)),
  );
  assert.ok(!JSON.stringify(cached).includes(plan));
  assert.deepEqual(planIndex.apply(cached, off), fold(...session));
  assert.equal(approvedPlan(fold(...session)).seq, call.seq);
  assert.equal(
    approvedPlan(session.reduce(planIndex.apply, planIndex.init({}, 5))),
    undefined,
  );
  assert.equal(
    approvedPlan(fold(...session, { ...active, seq: 5 }, { ...off, seq: 6 })),
    undefined,
  );
});

test("Manual exit, dismissal, rejection and quoted or mismatched results cannot authorize execution", () => {
  for (const entry of [
    { ...result, type: "user/message" },
    { ...result, sourceEventSeqs: [0] },
    { ...result, sourceEventSeqs: undefined },
    { ...result, data: { message: { ...message, toolCallId: "other" } } },
    { ...result, data: { message: { ...message, isError: true } } },
    {
      ...result,
      data: {
        message: {
          ...message,
          content: [{ type: "text", text: "Plan approved" }],
        },
      },
    },
    {
      ...result,
      data: {
        message: {
          ...message,
          content: [
            {
              type: "text",
              text: "The user dismissed the plan review to reply in their own words; plan mode remains active.",
            },
          ],
        },
      },
    },
  ])
    assert.equal(approvedPlan(fold(active, call, entry, off)), undefined);
  for (const args of ["{", "{}", JSON.stringify({ plan: "bad title" })])
    assert.equal(
      approvedPlan(
        fold(
          active,
          { ...call, data: { ...call.data, arguments: args } },
          result,
          off,
        ),
      ),
      undefined,
    );
  for (const events of [
    [active, off],
    [active, call, off],
    [call, result, off],
    [active, call, result, { ...call, seq: 4 }, off],
  ])
    assert.equal(approvedPlan(fold(...events)), undefined);
});

test("Nested DSH approval uses the settled dispatch and preserves the exact Markdown", async () => {
  const dispatch = {
    type: "tool/ptc-dispatch",
    seq: 2,
    data: {
      subCallId: "nested",
      name: "exit_plan_mode",
      arguments: { plan },
      isError: false,
      content,
    },
  };
  const ref = approvedPlan(fold(active, dispatch, off));
  assert.equal(ref.id, "nested");
  const notice = await planContext(
    { readEvents: async () => [dispatch], deriveMessages: () => [] },
    ref,
  );
  assert.ok(notice.includes(JSON.stringify(plan)));
  assert.equal(
    approvedPlan(
      fold(active, { ...dispatch, type: "tool/ptc-dispatch-start" }, off),
    ),
    undefined,
  );
  assert.equal(
    approvedPlan(
      fold(
        active,
        { ...dispatch, data: { ...dispatch.data, isError: true } },
        off,
      ),
    ),
    undefined,
  );
});

test("Atlas reuses native context and restores only the selected plan after compaction", async () => {
  const ref = approvedPlan(fold(...session));
  const history = [
    {
      role: "assistant",
      content: [{ type: "tool-call", id: "call-id", ...call.data }],
    },
  ];
  const owner = {
    readEvents: async (from, to) => {
      assert.deepEqual([from, to], [2, 3]);
      return [call];
    },
    deriveMessages: () => history,
  };
  assert.equal(await planContext(owner, ref), undefined);
  history.pop();
  const restored = await planContext(owner, ref);
  assert.ok(restored.includes(JSON.stringify(plan)));
  history.push({
    role: "user",
    source: { kind: "dsh-omo" },
    content: [{ type: "text", text: restored }],
  });
  assert.equal(await planContext(owner, ref), undefined);
  await assert.rejects(
    () => planContext({ ...owner, readEvents: async () => [] }, ref),
    /DSH/,
  );
});

test("Only the native todo snapshot following this approval is recovered after compaction", async () => {
  const todo = {
    seq: 6,
    type: "todo/write",
    data: { todos: [{ status: "completed", content: "调查入口" }] },
  };
  const state = fold(...session, todo, {
    seq: 7,
    type: "turn/start",
    data: {},
  });
  const before = fold({ ...todo, seq: 0 }, ...session);
  assert.equal(approvedPlan(before).todoSeq, undefined);
  assert.equal(approvedPlan(state).todoSeq, 6);
  assert.ok(!JSON.stringify(state).includes("调查入口"));
  const notice = await planContext(
    {
      readEvents: async (from) => [from === 2 ? call : todo],
      deriveMessages: () => [],
    },
    approvedPlan(state),
  );
  assert.ok(notice.includes(JSON.stringify(plan)));
  assert.ok(notice.includes(JSON.stringify(todo.data.todos)));
});

test("Role guidance, delegation metadata and built-in skills never route to an old plan file", () => {
  const old =
    /\.omo\/(plans|notepads)\b|\/start-work|ulw-execute|boulder\.json/i;
  assert.equal(builtinCommands()["ulw-execute"], undefined);
  assert.doesNotMatch(JSON.stringify(agentMetadata), old);
  assert.doesNotMatch(JSON.stringify(builtinSkills()), old);
  for (const role of ["prometheus", "momus", "atlas"])
    for (const model of [
      "qa/fixture",
      "openai/gpt-5.5",
      "anthropic/claude-opus-4-7",
    ])
      assert.doesNotMatch(rolePrompt(role, model), old);
});
