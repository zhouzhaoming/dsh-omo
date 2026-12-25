import test from "node:test";
import assert from "node:assert/strict";
import { Delivery } from "../src/host/delivery.ts";
import {
  quality,
  resultQuality,
  publicResult,
} from "../src/host/child-result.ts";
import { Assignments } from "../src/host/assignments.ts";

const child = { id: "one", role: "explore" };
test("native empty retries stay distinct from corrections and a failed child cannot auto-resume", () => {
  const d = new Delivery("追加资料");
  d.start(child.id, child.role);
  d.metrics.retry(child.id, 73, "TRANSPORT");
  for (const seq of [81, 84, 87, 90, 93, 93])
    d.metrics.retry(child.id, seq, "EMPTY_RESPONSE");
  d.end(child, "error", "");
  assert.equal(d.claimRecovery(child.id), false);
  assert.equal(d.results[0].quality, "failed");
  assert.match(d.metrics.summary(), /宿主重试 6（空响应 5）/);
  assert.match(d.metrics.summary(), /自动补交 0 次/);
});
const answer =
  "核对结果\n<results>清单来自工作日志，共 32 项，见 notes.md:2。</results>";
const ack =
  "后台任务（最近会话）已在我的最终摘要之前完成并读取，其结果已并入汇总清单。与最终结论一致，无遗漏项。无待处理任务。";
const notice =
  "background job pwsh-fixture finished [status: completed, exit code: 0]. Read its output with job_output.";
const text = (text) => ({ type: "text", text });
test("notification retains native summary and only restores the matching closing body", () => {
  const d = deliver();
  assert.deepEqual(d.notification("one", [text("summary"), text(ack)]), [
    text("summary"),
    text(answer),
  ]);
  assert.deepEqual(d.notification("two", [text("summary"), text(ack)]), [
    text("summary"),
    text(ack),
  ]);
  assert.equal(
    d.notification("one", [text("summary"), text("有误")])[1].text,
    "有误",
  );
  assert.equal(
    deliver("后台作业已完成，结果已纳入报告。").results[0].quality,
    "delivered",
  );
});
const reply = (seq, str, extra = []) => ({
  seq,
  type: "assistant/message",
  data: {
    message: {
      content: [{ type: "reasoning", text: "hidden" }, text(str), ...extra],
    },
  },
});
const job = (str = notice) => ({
  seq: 3,
  type: "user/message",
  data: { source: { kind: "tool-jobs" }, content: [text(str)] },
});
function deliver(last = ack, notif = job(), reason = "completed", extra = []) {
  const d = new Delivery("汇总最近工作");
  d.start(child.id, child.role);
  for (const e of [
    reply(2, answer, extra),
    notif,
    reply(4, last),
    reply(2, "replay"),
  ])
    d.record(child.id, e);
  d.end(child, reason, last);
  return d;
}
test("status-only responses are not deliverables, short verifiable answers survive", () => {
  for (const t of [
    "我已掌握全部所需数据。正在将结果发送给负责人：",
    "已完整读取全部 7 个文件。正在整理结果并将其发送给负责人。",
    ack,
  ])
    assert.equal(quality("completed", t), "missing", t);
  for (const t of [
    "无匹配，已查 7 份文件",
    "没有找到。",
    "v0.8.1",
    "已完整读取全部 7 个文件。两处冲突见 a.md:2。",
    "我会发送给负责人。实际为 2 项。",
  ])
    assert.equal(quality("completed", t), "delivered", t);
  assert.equal(quality("error", ack), "failed");
});
test("only a native successful job acknowledgement may reuse a same-run answer", () => {
  const d = deliver();
  assert.equal(d.results[0].quality, "delivered");
  assert.equal(d.resolve("one", "completed", ack), answer);
  assert.doesNotMatch(
    publicResult({
      stopReason: "completed",
      output: d.resolve("one", "completed", ack),
    }),
    /hidden/,
  );
  assert.match(d.metrics.summary(), /成果复用 1/);
  d.start("one", child.role);
  d.end(child, "completed", ack);
  assert.deepEqual(d.missing(), ["one"]);
  assert.equal(d.resolve("one", "completed", ack), ack);
  for (const last of [
    "更正为 1 项。",
    "撤回先前结论。",
    ack + "更正为 2 项。",
    "部分完成，仍缺日志。",
  ]) {
    const r = deliver(last);
    assert.equal(r.resolve("one", "completed", last), last);
  }
  for (const notif of [
    job("job failed"),
    job(notice + " NEW DATA"),
    { ...job(), data: { ...job().data, source: { kind: "user" } } },
  ])
    assert.deepEqual(deliver(ack, notif).missing(), ["one"]);
  assert.deepEqual(
    deliver(ack, job(), "completed", [{ type: "tool-call" }]).missing(),
    ["one"],
  );
  assert.equal(deliver(ack, job(), "error").results[0].quality, "failed");
});
test("receipt recovery cannot cross a request or ignore permission denial", () => {
  const d = new Delivery("总结");
  d.start("one", child.role);
  d.record("one", reply(2, answer));
  d.record("one", job());
  d.deny("one");
  d.end(child, "completed", ack);
  assert.equal(d.results[0].quality, "blocked");
  assert.equal(
    resultQuality(
      JSON.parse(
        publicResult({ stopReason: "completed", output: ack }, false, true),
      ),
    ),
    "blocked",
  );
  const a = new Assignments();
  a.begin("p", "first").start("one", child.role);
  assert.equal(a.begin("p", "next").resolve("one", "completed", ack), ack);
});
