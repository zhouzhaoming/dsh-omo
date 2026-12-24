import test from "node:test";
import assert from "node:assert/strict";
import {
  firstAvailable,
  modelKey,
  ModelOrder,
  retryableFailure,
  uniqueModels,
} from "../src/host/routing.ts";
import { Continuations } from "../src/host/continuation.ts";
import { readSessions, transcript } from "../src/host/session-query.ts";
import { expansions } from "../src/host/keywords.ts";
import { detectKeywordsWithType } from "../dist/upstream.js";

const low = { provider: "dsh", model: "native", reasoningEffort: "low" };
const high = { ...low, reasoningEffort: "high" };
const fallback = { provider: "dsh", model: "backup" };
test("model identity includes the provider and reasoning level", () => {
  assert.notEqual(modelKey(low), modelKey(high));
  assert.deepEqual(uniqueModels([null, low, { ...low }, high, fallback]), [
    low,
    high,
    fallback,
  ]);
});
test("round-robin is per role or category, keeps fallback last and does not mutate configuration", () => {
  const d = {
    model: low,
    models: [high],
    fallbackModels: [fallback, high],
    distribution: "roundRobin",
  };
  const order = new ModelOrder();
  assert.deepEqual(order.candidates("role/a", d), [low, high, fallback]);
  assert.deepEqual(order.candidates("role/b", d), [low, high, fallback]);
  assert.deepEqual(order.candidates("role/a", d), [high, low, fallback]);
  assert.deepEqual(order.candidates("role/a", d), [low, high, fallback]);
  assert.deepEqual(d.models, [high]);
});
test("unavailable and aborted model selection never chooses an arbitrary alternative", async () => {
  const signal = AbortSignal.abort();
  const calls = [];
  const check = async (m) => {
    calls.push(m);
    if (m.model === "native") throw Error("unavailable");
  };
  assert.equal(await firstAvailable([low, fallback, high], check), fallback);
  assert.deepEqual(calls, [low, fallback]);
  await assert.rejects(firstAvailable([low], check), /unavailable/);
  await assert.rejects(firstAvailable([fallback], check, signal), {
    name: "AbortError",
  });
});
test("only transport failures and eligible HTTP statuses can trigger fallback", () => {
  for (const code of [
    "AUTH",
    "CONTENT_REFUSED",
    "INVALID_REQUEST",
    "ABORTED",
    "INVALID_CREDENTIAL",
    "UNKNOWN",
  ])
    assert.equal(retryableFailure({ code, status: 503 }), false);
  assert.ok(retryableFailure({ code: "SERVER", status: 503 }));
  assert.ok(retryableFailure({ code: "TRANSPORT" }));
  assert.equal(retryableFailure({ code: "SERVER", status: 503 }, [429]), false);
});
test("todo continuation is bounded, isolated by session, resets on progress and stops at turn end", () => {
  const c = new Continuations();
  const rows = [
    { content: "pending", status: "pending" },
    { content: "done", status: "completed" },
  ];
  c.observe("a", "todo/write", { todos: rows });
  assert.equal(c.next("b", 2), undefined);
  assert.deepEqual(c.next("a", 2), [rows[0]]);
  assert.deepEqual(c.next("a", 2), [rows[0]]);
  assert.equal(c.next("a", 2), undefined);
  c.observe("a", "todo/write", {
    todos: [{ ...rows[0], status: "in_progress" }],
  });
  assert.equal(c.next("a", 2).length, 1);
  c.observe("a", "turn/end", {});
  assert.equal(c.next("a", 2), undefined);
});
test("respect user refusal and requests for clarification", () => {
  for (const [type, data] of [
    ["tool/call", { name: "ask_user_question" }],
    [
      "tool/result",
      { message: { isError: true, content: "permission denied" } },
    ],
  ]) {
    const c = new Continuations();
    c.observe("s", "todo/write", {
      todos: [{ content: "one", status: "pending" }],
    });
    c.observe("s", type, data);
    assert.equal(c.next("s", 1), undefined);
  }
});
const user = {
  type: "user/message",
  seq: 1,
  time: 2,
  data: {
    source: { kind: "user" },
    content: [{ type: "text", text: "Question" }],
  },
};
const answer = {
  type: "assistant/message",
  seq: 2,
  time: 3,
  data: {
    message: {
      content: [
        { type: "thinking", text: "not for display" },
        { type: "text", text: "Visible answer" },
      ],
    },
  },
};
const events = [
  user,
  answer,
  { type: "user/message", data: { ...user.data, source: { kind: "system" } } },
  { type: "tool/call", seq: 3, data: { name: "grep" } },
  { type: "todo/write", data: { todos: ["a"] } },
];
const owner = { id: "current", cwd: process.cwd(), createdAt: 1 };
const fake = {
  listSessions: async () => [
    { header: owner, live: true },
    {
      header: { ...owner, id: "hidden", cwd: process.cwd() + "/other" },
      live: false,
    },
  ],
  readSession: async () => ({ session: owner, events }),
};
const query = (operation, args = {}) =>
  readSessions(fake, owner, operation, args, new AbortController().signal);
test("read and search sessions expose only visible messages in this workspace", async () => {
  assert.deepEqual(
    transcript(events).map((m) => m.text),
    ["Question", "Visible answer"],
  );
  assert.equal((await query("session_list")).length, 1);
  assert.equal(
    (await query("session_search", { query: "QUESTION" })).length,
    1,
  );
  assert.equal(
    (await query("session_search", { query: "QUESTION", case_sensitive: true }))
      .length,
    0,
  );
  const read = await query("session_read", {
    session_id: owner.id,
    limit: 1,
    from_end: true,
    include_transcript: true,
    include_todos: true,
  });
  assert.equal(read.messages[0].role, "assistant");
  assert.deepEqual(read.todos, ["a"]);
  assert.deepEqual(read.tools, [{ seq: 3, name: "grep" }]);
  assert.ok((await query("session_info", { session_id: owner.id })).hasTodos);
});
test("session ownership is validated at discovery and read time", async () => {
  await assert.rejects(query("session_read", { session_id: "hidden" }));
  await assert.rejects(query("session_search", { query: " " }));
  await assert.rejects(
    query("session_list", { project_path: "../somewhere-else" }),
  );
  await assert.rejects(query("session_list", { from_date: "invalid" }));
  await assert.rejects(
    readSessions(
      {
        ...fake,
        readSession: async () => ({
          session: { ...owner, cwd: owner.cwd + "/other" },
          events,
        }),
      },
      owner,
      "session_read",
      { session_id: owner.id },
      new AbortController().signal,
    ),
  );
});
test("system reminders, slash commands and planning sessions cannot spuriously enable ULW", () => {
  const cfg = {
    keywords: ["ulw"],
    auto: false,
    roles: {},
    categories: {},
    goal: false,
  };
  for (const [text, role] of [
    ["<system-reminder>ulw</system-reminder> normal", "sisyphus"],
    ["ulw", "prometheus"],
    ["[SYSTEM DIRECTIVE: ulw]", "atlas"],
    ["/goal ulw", "sisyphus"],
  ]) {
    assert.deepEqual(
      expansions(text, cfg, role, undefined, false, detectKeywordsWithType),
      [],
    );
  }
});
