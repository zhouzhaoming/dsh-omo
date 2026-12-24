import test from "node:test";
import assert from "node:assert/strict";
import { writerBrief } from "../src/host/writing.ts";

const user = (text, kind = "user") => ({
  type: "user/message",
  data: { source: { kind }, content: [{ type: "text", text }] },
});
const session = (...events) => ({
  surface: { nodes: events.map((_, i) => i) },
  eventAt: (i) => events[i],
});

test("writer forwards only the task unless explicitly asked to summarize this conversation", () => {
  const task = "请写一篇 README";
  assert.equal(writerBrief(task, undefined), task);
  assert.equal(
    writerBrief("不用参考当前对话，写一首诗", undefined),
    "不用参考当前对话，写一首诗",
  );
  assert.equal(writerBrief("根据当前会话总结", session()), "根据当前会话总结");
});

test("conversation excerpt excludes hidden context, prior commands, reasoning and tool content", () => {
  const prompt = writerBrief(
    "根据当前会话生成交付文档",
    session(
      user("需求记录"),
      user("hidden", "runtime-context"),
      {
        type: "tool/result",
        data: { content: [{ type: "text", text: "rawlog" }] },
      },
      {
        type: "assistant/message",
        data: {
          message: {
            content: [
              { type: "reasoning", text: "private" },
              { type: "text", text: "已验收" },
              { type: "tool-call", text: "arguments" },
            ],
          },
        },
      },
      user("@writer 之前的请求"),
    ),
  );
  assert.match(prompt, /需求记录.*已验收/);
  assert.doesNotMatch(prompt, /hidden|private|rawlog|arguments|之前的请求/);
});

test("writer bounds conversation material by messages and characters", () => {
  const task = "Summarize this discussion";
  const brief = writerBrief(
    task,
    session(...Array.from({ length: 10 }, (_, i) => user("entry" + i))),
  );
  assert.doesNotMatch(brief, /entry3/);
  assert.match(brief, /entry4.*entry9/);
  const long = writerBrief(task, session(user("a".repeat(9000))));
  assert.equal(long.match(/a{100,}/)[0].length, 6000);
});
