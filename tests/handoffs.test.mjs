import { test } from "node:test";
import assert from "node:assert/strict";
import { assignmentKey, Handoffs, sections } from "../src/host/handoffs.ts";
import { Assignments } from "../src/host/assignments.ts";
import { distinctExplorations, runBatch } from "../src/host/batch.ts";

const ok = () => true;
test("an echoed source with a redundant no-write tail is admitted only once", () => {
  const doc = {
    description: "Read approved letter",
    prompt:
      "只读取证，禁止修改文件。仅核对通知的正文和版本号。只读，不得改文件。",
    subagent_type: "explore",
    write_scopes: [],
  };
  const sheet = {
    ...doc,
    description: "Read count",
    prompt: "核对仓库表的验收状态。",
  };
  const echo = {
    ...doc,
    prompt: "只读取证，禁止修改文件。仅核对通知的正文和版本号。",
  };
  const batch = [doc, sheet, echo];
  assert.deepEqual(distinctExplorations(batch), [doc, sheet]);
  const implicit = { ...doc, write_scopes: undefined };
  const matching = { ...doc, load_skills: [] };
  assert.deepEqual(distinctExplorations([implicit, sheet, matching]), [
    doc,
    sheet,
  ]);
  assert.equal(implicit.write_scopes, undefined);
  for (const different of [
    echo,
    { ...doc, write_scopes: ["a.ts"] },
    { ...doc, load_skills: ["office"] },
    { ...doc, description: "Independent review" },
  ]) {
    assert.equal(distinctExplorations([implicit, sheet, different]).length, 3);
  }
  assert.equal(batch.length, 3);
  for (const change of [
    { description: "独立复核冲突" },
    { subagent_type: "oracle" },
    { prompt: echo.prompt + "复核第三节。" },
    { write_scopes: undefined },
    { write_scopes: ["rewrite"] },
    { resources: ["cache"] },
    { load_skills: ["office"] },
    { inputs: [{ ref: "R", revision: 1 }] },
    { after: [1] },
  ])
    assert.equal(
      distinctExplorations([doc, sheet, { ...echo, ...change }]).length,
      3,
    );
  assert.equal(distinctExplorations([doc, echo]).length, 2);
  assert.equal(
    distinctExplorations([...batch, { ...sheet, after: [2] }]).length,
    4,
  );
});
const signal = new AbortController().signal;
function publish(store, id, text, selection) {
  store.start(id, selection);
  store.publish(id, [
    { type: "reasoning", text: "HIDDEN" },
    { type: "text", text },
  ]);
  return store.receipt(id, text);
}
const pick = (result, ...items) => ({
  ref: result.ref,
  revision: result.revision,
  items,
});

test("handoff mentions never auto-share, leak text or relaunch a consumer without inputs", () => {
  const store = new Handoffs();
  const a = publish(store, "a", "Only the parent sees this line");
  const b = publish(store, "b", "Unselected result");
  const prompt = "核对 " + a.ref + " 与 " + b.ref;
  const request = [{ ref: a.ref, revision: a.revision }];
  assert.throws(
    () => store.checkMentions(prompt, request),
    (err) =>
      err.message.includes(b.ref) &&
      !err.message.includes(a.ref) &&
      !err.message.includes("Unselected result"),
  );
  assert.throws(() => store.checkMentions(prompt), /inputs/);
  store.checkMentions("A self-contained summary");
  store.checkMentions(a.ref, request);
  const part = store.select(request, ok);
  publish(store, "writer", "selected", part);
  store.checkMentions(a.ref, undefined, "writer");
  assert.throws(
    () => store.checkMentions(b.ref, undefined, "writer"),
    /inputs/,
  );
  publish(store, "a", "New revision");
  assert.throws(
    () => store.checkMentions(a.ref, undefined, "writer"),
    /inputs/,
  );
  new Handoffs().checkMentions(a.ref);
});

test("four long reports can be handed to one writer by section without replay or truncation", () => {
  const store = new Handoffs();
  const reports = [1, 2, 3, 4].map((n) =>
    publish(
      store,
      "source" + n,
      "## Unrelated\n" +
        "x".repeat(9650) +
        "\n## Verified\n" +
        "Claim " +
        n +
        " https://e.example/item/" +
        n +
        "\n2026-12-24\nContradiction " +
        n,
    ),
  );
  assert.throws(() => store.select(reports, ok), /24000/);
  const bundle = store.select(
    reports.map((r) => pick(r, "A2")),
    ok,
  );
  assert.doesNotMatch(bundle.text, /HIDDEN|Unrelated|xxxx/);
  assert.equal(bundle.links.size, 4);
  for (const n of [1, 2, 3, 4]) {
    assert.ok(bundle.text.includes("Claim " + n));
    assert.ok(bundle.text.includes("Contradiction " + n));
    assert.ok(bundle.links.has("https://e.example/item/" + n));
  }
  store.start("writer", bundle);
  assert.deepEqual(store.audit("writer", [...bundle.links].join("\n")), []);
  assert.match(store.audit("writer", "https://e.example/item/1")[0], /1\/4/);
  assert.match(
    store.audit("writer", "# Report with no sources")[0],
    /no original/,
  );
  assert.match(store.audit("writer", "#" + reports[0].ref)[0], /unresolved/);
  assert.match(store.summary(), /引用 4 次/);
  assert.doesNotMatch(store.summary(), /e.example|Claim|HIDDEN|source1/);
});
test("a preamble, nested code, a table and its source remain lossless and ordered", () => {
  const input =
    "Scope\r\n## A\r\n~~~js\r\n## inside\r\n~~~\r\n## B\n|x|y|\n|1|2|\nSource\n";
  const parts = sections(input);
  assert.equal(parts.join(""), input);
  assert.equal(parts.length, 3);
  assert.match(parts[1], /inside/);
  assert.match(parts[2], /Source/);
  const store = new Handoffs();
  const source = publish(store, "sheet", input);
  const data = store.select([pick(source, "A3")], ok);
  assert.match(data.text, /1\|2.*Source/);
  assert.doesNotMatch(data.text, /inside|Scope/);
  const long = publish(store, "oversize", "ab".repeat(14000));
  assert.throws(() => store.select([long], ok), /24000/);
});
test("a revised contract expires derived work only, invalidates queued reads and forbids cycles", () => {
  const store = new Handoffs();
  const api = publish(store, "api", "## Contract\nv1: required");
  const selection = store.select([api], ok);
  const client = publish(store, "client", "v1 client", selection);
  const test = publish(store, "tests", "tests v1", store.select([client], ok));
  const other = publish(store, "unrelated", "ui.css");
  assert.throws(() => store.select([test], ok, "api"), /循环/);
  const next = publish(store, "api", "## Contract\nv2: optional");
  assert.equal(next.ref, api.ref);
  assert.equal(next.revision, 2);
  assert.equal(store.valid(selection, ok), false);
  for (const record of [api, client, test])
    assert.throws(() => store.select([record], ok), /已失效/);
  const changes = store.changes();
  assert.ok(changes.includes(client.ref) && changes.includes(test.ref));
  assert.ok(!changes.includes(other.ref));
  assert.equal(store.changes(), "");
  assert.match(store.select([next, other], ok).text, /v2: optional.*ui.css/);
  assert.throws(() => store.checkContinuation("client"), /上游已修订/);
  assert.throws(
    () => store.checkContinuation("client", store.select([other], ok)),
    /上游已修订/,
  );
  const updated = store.select([next], ok, "client");
  store.checkContinuation("client", updated);
  const fresh = publish(store, "client", "client v2", updated);
  assert.equal(fresh.revision, 2);
  assert.ok(store.stale("tests"));
});
test("parallel tasks can apply identical checks to disjoint sections and cannot repeat the same scope", async () => {
  const store = new Handoffs();
  const result = publish(store, "rows", "## Jan\nTotal 30\n## Feb\nTotal 20");
  const job = (...items) => ({
    prompt: "Check totals",
    inputs: [pick(result, ...items)],
  });
  const a = new Assignments();
  const preflight = (jobs) => a.preflight({}, "/project", "main", signal, jobs);
  await preflight([job("A1"), job("A2")]);
  await assert.rejects(preflight([job("A1", "A2"), job("A2", "A1")]), /重复/);
  assert.notEqual(assignmentKey(job("A1")), assignmentKey(job("A2")));
  assert.notEqual(
    assignmentKey({ prompt: "merge", after: [0] }),
    assignmentKey({ prompt: "merge", after: [1] }),
  );
  const jan = store.select(job("A1").inputs, ok);
  assert.match(jan.text, /Jan.*Total 30/);
  assert.doesNotMatch(jan.text, /Feb/);
});
test("missing, foreign, revoked, malformed and optional references never expand access", () => {
  const store = new Handoffs(),
    other = new Handoffs();
  const result = publish(store, "a", "## A\none\n## B\ntwo");
  publish(other, "a", "foreign");
  assert.throws(() => other.select([result], ok), /范围/);
  assert.throws(() => store.select([result], () => false), /范围/);
  const { text } = store.select([{ ...result, required: false }], () => false);
  assert.match(text, /unavailable_optional_indices":\[0\]/);
  assert.doesNotMatch(text, /one|two/);
  for (const bad of [
    { ...result, revision: 0 },
    { ...result, ref: "a" },
    pick(result),
    pick(result, "A2", "A2"),
    pick(result, "A3"),
    pick(result, "A0"),
  ])
    assert.throws(() => store.select([bad], ok));
  assert.throws(() => store.select([result, result], ok));
  const pending = store.select([result], ok);
  assert.equal(
    store.valid(pending, () => false),
    false,
  );
  store.clear();
  assert.throws(() => store.select([result], ok));
  assert.equal(store.valid(pending, ok), false);
});
test("suspected credentials are excluded from receipts and inline after", async () => {
  const store = new Handoffs();
  for (const text of [
    "https://user:pass@example.org",
    "https://e.com/?token=private",
    'api_key="testValue"',
    "Authorization: Bearer private",
    "https://e.com/?X-Amz-Signature=q",
  ]) {
    assert.equal(publish(store, "a", text), undefined);
    const result = await runBatch(
      [[], [0]],
      signal,
      async (i) => {
        assert.equal(i, 0);
        return {
          session_id: "a",
          output: JSON.stringify({ stopReason: "completed", output: text }),
        };
      },
      false,
    );
    assert.equal(result[1].status, "rejected");
  }
});
test("only typed direct child ends create references, only recipients see the assigned material", async () => {
  const a = new Assignments();
  const req = a.begin("main", "联网检索后生成调研报告.md");
  async function start(id, parent, selection) {
    await a.reserve(
      {},
      "/project",
      parent,
      { id, role: "custom" },
      id,
      {},
      signal,
      false,
      { selection },
    );
    const event = { id, parentSessionId: parent, runId: id + "-native" };
    a.start(event);
    return event;
  }
  const e = await start("one", "main");
  assert.equal(a.owned("one"), undefined);
  const answer = "source https://e.example/a";
  const complete = {
    ...e,
    stopReason: "completed",
    lastAssistantMessage: answer,
  };
  a.end({ ...complete, runId: "other" });
  assert.equal(req.handoffs.receipt("one", answer), undefined);
  a.end(complete);
  const ref = req.handoffs.receipt("one", answer);
  const grant = req.handoffs.select([ref], ok);
  const writer = await start("writer", "main", grant);
  assert.ok(a.restriction("writer", "web_search", {}));
  assert.ok(a.restriction("writer", "send_message", { agent: "sibling" }));
  assert.equal(
    a.restriction("writer", "send_message", { agent: "lead" }),
    undefined,
  );
  assert.equal(a.restriction("writer", "read", {}), undefined);
  const nested = await start("nested", "writer");
  a.end({ ...complete, ...nested });
  assert.equal(req.handoffs.receipt("nested", answer), undefined);
  req.observe(
    "write",
    { file_path: "doc.md", content: "# No links" },
    true,
    undefined,
    "writer",
  );
  assert.match(req.receipt(), /no original/);
  req.observe(
    "edit",
    { file_path: "doc.md" },
    true,
    undefined,
    "writer",
    answer,
  );
  assert.doesNotMatch(req.receipt(), /no original/);
  a.end({ ...complete, ...writer });
  a.begin("main", "new request");
  assert.ok(req.lifetime.signal.aborted);
  assert.equal(req.handoffs.receipt("one", answer), undefined);
  assert.throws(() => a.owned("main").handoffs.select([ref], ok));
  a.close();
  assert.equal(a.owned("main"), undefined);
});
test("blocked, denied, failed, partial and progress-only results are never published", async () => {
  const a = new Assignments();
  const work = a.begin("p", "调研");
  for (const [i, text] of [
    "权限不足",
    "secret",
    "failed",
    "部分完成 一部分",
    "正在将结果发送给负责人。",
  ].entries()) {
    const id = String(i);
    await a.reserve(
      {},
      "/work",
      "p",
      { id, role: "explore" },
      id,
      {},
      signal,
      true,
    );
    const event = { id, runId: id, parentSessionId: "p" };
    a.start(event);
    if (i === 1) work.deny(id);
    a.end({
      ...event,
      stopReason: i === 2 ? "aborted" : "completed",
      lastAssistantMessage: text,
    });
    assert.equal(work.handoffs.receipt(id, text), undefined);
  }
});
