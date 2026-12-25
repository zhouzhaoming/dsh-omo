import test from "node:test";
import assert from "node:assert/strict";
import { Delivery } from "../src/host/delivery.ts";
import { foldShell, focusJson } from "../src/host/diagnostics.ts";

const diagnostic = (n) =>
  "Cannot invoke method.\r\nAt line:1 char:" +
  n +
  "\r\n+   [math]::Min()\r\n    + CategoryInfo : InvalidOperation: RuntimeException\r\n    + FullyQualifiedErrorId : MethodInvocationNotSupportedInConstrainedLanguage\r\n";
const body =
  "[stderr]\n" +
  (diagnostic(53) + diagnostic(76)).repeat(20) +
  "incomplete tail";
const command = {
  command: "Get-ChildItem | ForEach-Object { [math]::Min(50,$_.Length) }",
};

function projection(task = "搜集资料", role = "explore") {
  const d = new Delivery(task);
  d.start("c", role);
  let n = 0;
  const result = (
    content = body,
    name = "pwsh",
    args = command,
    error = false,
  ) => {
    const callId = "c-" + n;
    const m = {
      role: "tool",
      id: "m-" + n,
      toolCallId: callId,
      content: [{ type: "text", text: content }],
      isError: error,
    };
    const a = {
      seq: ++n,
      type: "tool/call",
      data: { name, arguments: JSON.stringify(args), callId },
    };
    const b = { seq: ++n, type: "tool/result", data: { message: m } };
    for (const e of [a, b, a, b])
      d.diagnostics.observe("c", e, d.metrics, true);
    return m;
  };
  return {
    d,
    result,
    project: (m, id = "c") => d.diagnostics.project(id, [m])[0].content[0].text,
  };
}

test("collapse repeated diagnostics only, retaining distinct objects, positions, partial output and stdout", () => {
  const mixed = "normal data\n" + body;
  const short = foldShell(mixed);
  assert.ok(short.length < mixed.length * 0.2);
  assert.match(short, /^normal data/);
  assert.match(short, /char:53/);
  assert.match(short, /char:76/);
  assert.equal(short.match(/另重复 19 次/g).length, 2);
  assert.match(short, /incomplete tail$/);
  assert.equal(
    foldShell(mixed.replace("[stderr]", "[output]")),
    mixed.replace("[stderr]", "[output]"),
  );
});
test("only model view changes; same-session errors, duplicate events and unrelated work", () => {
  const { d, result, project } = projection();
  const m = result();
  assert.ok(project(m).length < body.length);
  assert.equal(m.content[0].text, body);
  assert.equal(project(m, "foreign"), body);
  assert.equal(
    project({ ...m, content: [{ type: "text", text: "pruned" }] }),
    "pruned",
  );
  assert.equal(d.diagnostics.blocked("c", "pwsh", command), undefined);
  result();
  assert.ok(d.diagnostics.blocked("c", "pwsh", command));
  assert.equal(
    d.diagnostics.blocked("c", "pwsh", { command: "Get-Location" }),
    undefined,
  );
  assert.equal(d.diagnostics.blocked("other", "pwsh", command), undefined);
  assert.match(d.metrics.summary(), /异常 2/);
  result("actual stdout\n" + body);
  assert.equal(d.diagnostics.blocked("c", "pwsh", command), undefined);
  for (const p of [
    projection("请原样输出"),
    projection("code", "sisyphus-junior"),
  ]) {
    assert.equal(p.project(p.result()), body);
  }
});
test("long grep results keep file and key, deliberate repeat restores full lines", () => {
  const { project, result } = projection();
  const line =
    'data.json\nLine 1: {"payload":"' +
    "x".repeat(13000) +
    '","title":"keep this"}';
  const args = { pattern: '"title":.*' };
  const first = project(result(line, "grep", args));
  assert.match(first, /data.json\nLine 1/);
  assert.match(first, /keep this/);
  assert.ok(first.length < 1000);
  assert.equal(project(result(line, "grep", args)), line);
  assert.equal(focusJson(line, ".*"), line);
});
test("missing usage fields stay unknown while reported zeroes remain zero", () => {
  const { d } = projection();
  d.metrics.message("c", 2, false, { outputTokens: 0 });
  assert.match(d.metrics.summary(), /输入 未上报，输出 0，缓存读取 未上报/);
});
test("per-lane metrics retain correction cost, count native retries once, disclose no paths", () => {
  const { d } = projection();
  d.metrics.message("c", 3, false, { inputTokens: 11, outputTokens: 5 });
  d.metrics.retry("c", 5);
  d.metrics.retry("c", 5);
  d.end({ id: "c", role: "explore" }, "completed", "");
  d.start("c", "explore", undefined, true);
  d.metrics.message("c", 8, false, { inputTokens: 7, outputTokens: 3 });
  d.end({ id: "c", role: "explore" }, "completed", "done");
  const stats = d.metrics.summary();
  assert.match(stats, /输入 18，输出 8/);
  assert.match(stats, /首次交付 0\/1/);
  assert.match(stats, /宿主重试 1/);
  assert.match(stats, /续接 1 次.*输入 7/);
  assert.match(stats, /自动补交 1 次/);
  assert.doesNotMatch(stats, /Get-ChildItem|\.json/);
});
