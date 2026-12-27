// Behavioral references: anomalyco/opencode d9d2a836, packages/core/test/
// subagent-completion, subagent-report, subagent-join-restart and session-compaction.
// The wire format, event sources and lifecycle remain native DSH.
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import {
  publicResult,
  ReportBuffer,
  resultQuality,
} from "../src/host/child-result.ts";
import { ResumeWatch } from "../src/host/child-resume.ts";
import { ReceiptEchoes } from "../src/host/reuse.ts";

const text = (text) => ({ type: "text", text });
const envelope = (result) => JSON.parse(publicResult(result));

test("OpenCode completion: join visible text and omit tools, media and private analysis", () => {
  const report = envelope({
    stopReason: "completed",
    output: [
      text("First"),
      { type: "reasoning", text: "private" },
      { type: "tool-call", name: "read" },
      { type: "image", data: "base64-only" },
      text("Second"),
    ],
  });
  assert.deepEqual(report.output, [text("First\nSecond")]);
  assert.equal(resultQuality(report), "delivered");
});

test("OpenCode completion: no final text is a gap, not a finished handoff", () => {
  const report = envelope({
    stopReason: "completed",
    output: [{ type: "reasoning", text: "progress" }],
  });
  assert.deepEqual(report.output, []);
  assert.equal(resultQuality(report), "missing");
});

for (const stopReason of ["error", "aborted"]) {
  test(
    "OpenCode completion preserves the terminal reason and evidence: " +
      stopReason,
    () => {
      const body = "Checked two files. Third file unreadable.";
      const report = envelope({
        stopReason,
        output: body,
        reason: "stopped by host",
      });
      assert.deepEqual(report, {
        stopReason,
        output: body,
        reason: "stopped by host",
      });
      assert.equal(resultQuality(report), "failed");
    },
  );
}

test("OpenCode child reports: only acknowledge the child whose answer was delivered", () => {
  const echoes = new ReceiptEchoes();
  const receipt = [
    text("finished"),
    text("Its closing message:"),
    text("same result"),
  ];
  echoes.remember("one", [text("same result")]);
  assert.deepEqual(echoes.settle("two", receipt), receipt);
  assert.deepEqual(echoes.settle("one", receipt), [receipt[0]]);
  assert.deepEqual(echoes.settle("one", receipt), receipt);
});

test("OpenCode report: never replay narration from a tool-calling step as the final answer", () => {
  const buffer = new ReportBuffer();
  const message = (seq, content) =>
    buffer.record({
      seq,
      type: "assistant/message",
      data: { message: { content } },
    });
  message(1, [
    text("Checking src/foo.ts"),
    { type: "tool-call", name: "read" },
  ]);
  buffer.record({
    seq: 2,
    type: "user/message",
    data: {
      source: { kind: "tool-jobs" },
      content: [
        text(
          "background job a finished [status: completed, exit code: 0]. Read its output with job_output.",
        ),
      ],
    },
  });
  message(3, [text("OK")]);
  assert.equal(buffer.lookup("OK"), undefined);
});

test("OpenCode restart: a claimed child consumes only its new completion, once", async () => {
  const notice = (id, answer) => ({
    id,
    source: {
      kind: "subagent-settled",
      senderSessionId: "a",
      stopReason: "completed",
    },
    content: [text("summary"), text("Its closing message:"), text(answer)],
  });
  const queue = [notice("old", "previous assignment")];
  const recovered = [];
  const watcher = new ResumeWatch({
    inbox: () => queue,
    status: async () => "inactive",
    valid: () => true,
    reconcile: (r) => recovered.push(r),
    interrupt: () => assert.fail("valid completion interrupted"),
  });
  const run = { id: "a", parentSessionId: "parent", runId: "new-turn" };
  watcher.start(run);
  queue.push(notice("before-claim", "older completion in transit"));
  watcher.claim("follow-up", {});
  queue.push(notice("new", "fresh evidence"));
  const final = await watcher.wait(
    "follow-up",
    new AbortController().signal,
    1000,
    5,
  );
  watcher.end({
    ...run,
    stopReason: "completed",
    lastAssistantMessage: "duplicate",
  });
  assert.deepEqual(final.lastAssistantMessage, [text("fresh evidence")]);
  assert.deepEqual(recovered, [final]);
});

test("OpenCode compaction: keep ordered checkpoint headings and references without embedding media", async () => {
  const hooks = registerHooks({
    resolve(id, context, next) {
      return id === "@dsh-omo/upstream"
        ? {
            shortCircuit: true,
            url: new URL("../dist/upstream.js", import.meta.url).href,
          }
        : next(id, context);
    },
  });
  try {
    const { summaryPrompt } = await import("../src/host/compaction.ts");
    const summary = summaryPrompt(
      "parent",
      [
        {
          id: "child-a",
          role: "explore",
          running: false,
          output: "data:image/png;base64,unused",
        },
      ],
      new Map([["child-a", "completed"]]),
    );
    assert.deepEqual(
      [...summary.matchAll(/^## (\d+)\./gm)].map((m) => m[1]),
      ["1", "2", "3", "4", "5", "6", "7", "8"],
    );
    assert.match(summary, /child-a/);
    assert.doesNotMatch(summary, /base64,unused/);
  } finally {
    hooks.deregister();
  }
});
