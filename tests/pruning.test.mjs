import assert from "node:assert/strict";
import test from "node:test";
import { duplicateResults, signature } from "../src/host/pruning.ts";
import { reuseNotice } from "../src/host/reuse.ts";
const call = (id, name = "read", args = '{"file":"a"}') => ({
  type: "assistant/message",
  data: {
    message: { content: [{ type: "tool-call", name, id, arguments: args }] },
  },
});
const result = (id, text = "text", isError = false, type = "text") => ({
  type: "tool/result",
  data: { message: { toolCallId: id, isError, content: [{ type, text }] } },
});
function candidates(events, opts = {}) {
  return duplicateResults(
    { surface: { nodes: events.keys() }, eventAt: (n) => events[n] },
    opts,
  ).map((x) => x.seq);
}
test("signature sorts nested object keys, preserves array order and rejects malformed arguments", () => {
  assert.equal(
    signature("a", '{"h":1,"k":{"l":1,"j":2}}'),
    signature("a", '{"k":{"j":2,"l":1},"h":1}'),
  );
  assert.notEqual(signature("a", "[2,1]"), signature("a", "[1,2]"));
  assert.equal(signature("a", "{"), undefined);
});
test("duplicate selection keeps the latest match and honors step windows", () => {
  const events = [
    call("1"),
    result("1"),
    call("2"),
    result("2"),
    call("3"),
    result("3"),
  ];
  assert.deepEqual(candidates(events), [1, 3]);
  assert.deepEqual(candidates(events, { turnProtection: { turns: 2 } }), [1]);
  assert.deepEqual(candidates(events, { turnProtection: {} }), []);
  assert.deepEqual(
    candidates(events, { turnProtection: { enabled: false } }),
    [1, 3],
  );
  assert.deepEqual(candidates(events, { protectedTools: ["read"] }), []);
});
test("a reuse notice never replaces the last full read or skill instructions", () => {
  for (const [name, notice] of [["read", reuseNotice.result], ["skill", reuseNotice.skill]]) {
    const events = [call("1", name), result("1", "evidence"), call("2", name), result("2", notice)];
    assert.deepEqual(candidates(events), [3]);
    assert.deepEqual(candidates(events, { turnProtection: { turns: 1 } }), []);
    assert.deepEqual(candidates(events.slice(2)), []);
    assert.deepEqual(candidates([...events, call("3", name), result("3", "new evidence")]).sort(), [1,3]);
    events[3].surfaceOp = { op: "replace" };
    assert.deepEqual(candidates(events), []);
  }
});
test("failures, images, user-requested protections and unmatched calls remain untouched", () => {
  for (const skip of [
    result("1", "err", true),
    result("1", "image", false, "image"),
    result("1", " "),
    result("0"),
  ]) {
    assert.deepEqual(candidates([call("1"), skip, call("2"), result("2")]), []);
  }
  for (const name of ["todo_write", "session_read", "subagent"]) {
    assert.deepEqual(
      candidates([call("1", name), result("1"), call("2", name), result("2")]),
      [],
    );
  }
  assert.deepEqual(
    candidates([call("1"), result("1"), call("2"), result("2", "fail", true)]),
    [],
  );
  assert.deepEqual(
    candidates([
      call("1"),
      result("1"),
      call("2", "read", '{"file":"b"}'),
      result("2"),
    ]),
    [],
  );
});
