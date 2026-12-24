import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Config } from "../src/host/schema.ts";
import { computeLineHash } from "../dist/upstream.js";
const hooks = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@dsh-omo/upstream")
      return {
        shortCircuit: true,
        url: new URL("../dist/upstream.js", import.meta.url).href,
      };
    return next(spec, ctx);
  },
});
const { HashlineReads, enhanceRead, hashlineTool } =
  await import("../src/host/hashline.ts");
const { adaptInputs } = await import("../src/host/tool-input.ts");
hooks.deregister();

function sample(
  text = ["one", "two", "}"],
  offset = 1,
  totalLines = text.length,
) {
  const lines = text.map((s, i) => ({ text: s, number: i + offset }));
  const value = { lines, offset, totalLines };
  const body =
    "<path>a</path>\n<type>file</type>\n<content>\n" +
    lines.map((l) => l.number + ": " + l.text).join("\n") +
    "\n\n(footer)\n</content>";
  const shown = enhanceRead(body, value),
    reads = new HashlineReads();
  reads.observe("a", value, shown);
  const id = (i) => i + "#" + computeLineHash(i, text[i - offset]);
  const input = (edits) => ({ file_path: "a", edits });
  return {
    reads,
    body,
    value,
    shown,
    id,
    input,
    edit: (...edits) => reads.translate(input(edits)),
  };
}
test("hashlines are opt-in, do not surface redacted text and skip truncated lines", () => {
  assert.equal(Config({}).hashlineEdit.get(), false);
  const f = sample(["private", "truncated... (line truncated to 500 chars)"]);
  assert.match(f.shown, /1#\w\w\|private\n2: truncated/);
  assert.throws(() => f.edit({ op: "append", lines: "bad" }), /Read this/);
  const body = f.body.replace("private", "***");
  assert.equal(enhanceRead(body, f.value), body);
  assert.equal(enhanceRead("", null), "");
});
test("absolute anchors for a partial window preserve newlines and reject off-window edits", () => {
  const f = sample(["{", "two", "}"], 5, 10);
  assert.deepEqual(
    f.edit({ op: "replace", pos: f.id(5), end: f.id(7), lines: null }),
    { file_path: "a", old_string: "\n{\ntwo\n}\n", new_string: "\n" },
  );
  assert.equal(
    f.edit({ op: "append", pos: f.id(7), lines: "x" }).new_string,
    "\n{\ntwo\n}\nx\n",
  );
  assert.throws(
    () => f.edit({ op: "replace", pos: "1#KK", lines: "x" }),
    /outside/,
  );
  assert.throws(() => f.edit({ op: "append", lines: "x" }), /boundary/);
  assert.throws(() => f.edit({ op: "prepend", lines: "x" }), /boundary/);
  assert.throws(
    () => f.edit({ op: "replace", pos: f.id(6), lines: "two" }),
    /No changes/,
  );
});
test("invalid or mixed edits never reach native execute and snapshots never cross roles", async () => {
  const f = sample(),
    op = { op: "replace", pos: f.id(2), lines: "changed" };
  let seen = 0;
  const t = hashlineTool(
    {
      description: "DSH",
      parameters: {},
      execute: async () => {
        seen++;
      },
    },
    f.reads,
  );
  await assert.rejects(
    t.execute({ ...f.input([op]), old_string: "two", new_string: "mixed" }, {}),
    /combine/,
  );
  await assert.rejects(
    t.execute({ ...f.input([op]), rename: "bad" }, {}),
    /combine/,
  );
  await assert.rejects(t.execute(f.input([op]), {}), /individual model/);
  assert.throws(
    () => new HashlineReads().translate(f.input([op])),
    /Read this/,
  );
  f.reads.forget();
  assert.throws(() => f.edit(op), /Read this/);
  assert.equal(seen, 0);
  await t.execute({ file_path: "a", old_string: "one", new_string: "A" }, {});
  assert.equal(seen, 1);
});
test("a valid hashline batch becomes the exact native args before approval and session logging", async () => {
  const f = sample();
  const args = JSON.stringify({
    ...f.input([
      { op: "prepend", pos: f.id(2), lines: ["new"] },
      { op: "replace", pos: f.id(3), lines: ["end"] },
    ]),
    sandbox_permissions: "require_escalated",
    justification: "test",
  });
  async function* source() {
    yield {
      type: "tool-call-delta",
      index: 1,
      id: "1",
      name: "edit",
      argumentsDelta: args.slice(0, 6),
    };
    yield { type: "tool-call-delta", index: 1, argumentsDelta: args.slice(6) };
    yield {
      type: "block-end",
      index: 1,
      block: { type: "tool-call", id: "1", name: "edit", arguments: args },
    };
  }
  const out = await Array.fromAsync(
    adaptInputs(source(), [], undefined, undefined, f.reads),
  );
  assert.equal(out.length, 2);
  assert.equal(out[0].argumentsDelta, out[1].block.arguments);
  assert.deepEqual(JSON.parse(out[1].block.arguments), {
    file_path: "a",
    old_string: "one\ntwo\n}",
    new_string: "one\nnew\ntwo\nend",
    sandbox_permissions: "require_escalated",
    justification: "test",
  });
  assert.deepEqual(
    await Array.fromAsync(adaptInputs(source(), [])),
    await Array.fromAsync(source()),
  );
});
test("large read windows keep only the unique changed neighborhood and preserve native replacements", () => {
  const lines = Array.from({ length: 450 }, (_, n) => "value-" + n);
  const f = sample(lines);
  for (const n of [1, 2, 70, 450]) {
    const args = f.edit({ op: "replace", pos: f.id(n), lines: ["updated"] });
    assert.ok(args.old_string.length < 90);
    const expected = [...lines];
    expected[n - 1] = "updated";
    assert.equal(
      lines.join("\n").replace(args.old_string, args.new_string),
      expected.join("\n"),
    );
  }
});
