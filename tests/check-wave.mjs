import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { join, basename, resolve } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-wave-[a-f0-9]{8}$/);
const dir = join(home, "sessions");
const roles = JSON.parse(
  fs.readFileSync(join(home, "storages", "dsh_omo.json"), "utf8"),
).tables.sessions;
const rows = fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => f.endsWith("session.v4.jsonl.zstd"))
  .map((f) => {
    const [h, ...es] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
      .toString()
      .trim()
      .split("\n")
      .map(JSON.parse);
    const get = (t) => es.filter((e) => e.type === t).map((e) => e.data);
    const end = es.filter((e) => e.type === "turn/end");
    assert.ok(
      end.length && end.every((e) => e.data.reason.kind === "completed"),
      h.id,
    );
    return {
      h,
      get,
      start: h.createdAt,
      end: end.at(-1).time,
      turns: end.length,
    };
  });
const summary = {};
for (const { h, get } of rows.filter((r) => !r.h.parentSession)) {
  const messages = get("user/message");
  const key = JSON.stringify(messages).match(/OMO_TEST_WAVE_([A-Z]+)/)[1];
  const reports = messages.filter((m) =>
    m.source?.summary?.startsWith("OMO · ULW ·"),
  );
  const kids = rows.filter((r) => r.h.parentSession === h.id);
  const details = kids.map((r) => ({
    id: r.h.id,
    role: roles[r.h.id].role,
    category: roles[r.h.id].category,
    label: r.get("subagent/descriptor")[0].label,
    model: r.get("request/header")[0].header.config.model,
    turns: r.turns,
  }));
  const peak = Math.max(
    0,
    ...kids.map(
      (r) =>
        kids.filter((other) => other.start <= r.start && other.end > r.start)
          .length,
    ),
  );
  const elapsed = kids.length
    ? Math.max(...kids.map((r) => r.end)) -
      Math.min(...kids.map((r) => r.start))
    : 0;
  console.log(key, kids.length, "agents, peak", peak, "time", elapsed);
  summary[key] = { peak, elapsed, details };
  if (key === "ECHO") {
    assert.equal(peak, 2);
    assert.equal(kids.length, 2);
    assert.ok(details.every((d) => d.role === "explore"));
    assert.ok(details.filter((d) => d.label.endsWith("Letter")).length === 1);
    assert.ok(
      details.filter((d) => d.label.endsWith("Inventory")).length === 1,
    );
    assert.match(JSON.stringify(get("tool/result")), /已合并 1 份/);
    continue;
  }
  if (key === "PARTITION") {
    assert.deepEqual(
      get("tool/result").map((t) => t.message.isError),
      [false],
    );
    assert.equal(peak, 4);
    assert.ok(details.every((d) => d.role === "explore"));
    assert.deepEqual(details.map((d) => d.label.slice(-8)).sort(), [
      "source A",
      "source B",
      "source C",
      "source D",
    ]);
    continue;
  }
  if (["OWNER", "LENGTH", "OFFICE"].includes(key)) {
    assert.equal(reports.length, 0, key);
    assert.deepEqual(
      details.map((d) => d.role),
      key === "OWNER" ? ["explore"] : [],
    );
    const tools = get("tool/call").map((t) => t.name);
    if (key === "OWNER") {
      assert.equal(kids[0].turns, 2);
      assert.match(JSON.stringify(messages), /Verified source: entry\.ts#start/);
      assert.doesNotMatch(JSON.stringify(messages), /向 lead 回传结果/);
      assert.deepEqual(tools, []);
    }
    if (key === "LENGTH") {
      assert.deepEqual(tools, ["pwsh", "pwsh", "pwsh"]);
      assert.match(
        JSON.stringify(get("tool/result").at(-1)),
        /QA_TOOL_RESTORED/,
      );
      assert.ok(get("tool/result").every((t) => !t.message.isError));
      assert.match(JSON.stringify(messages), /OMO · 答复长度/);
    }
    if (key === "OFFICE") {
      assert.equal(fs.existsSync(join(home, "work", "forbidden.py")), false);
      assert.ok(get("tool/result").every((t) => t.message.isError));
    }
    continue;
  }
  if (key === "REVISION") {
    assert.equal(kids.length, 2);
    const consumer = kids.find((k) => roles[k.h.id].category === "quick");
    const prompts = consumer.get("user/message").map((m) => JSON.stringify(m));
    assert.match(prompts[0], /src\/schema.ts#v1 required/);
    assert.match(prompts.at(-1), /src\/schema.ts#v2 nullable/);
    assert.doesNotMatch(prompts.at(-1), /#v1/);
    const results = get("tool/result").map((x) => x.message);
    assert.deepEqual(
      results.map((m) => m.isError),
      [false, false, false, true, false],
    );
    assert.match(JSON.stringify(results[3]), /已失效/);
    assert.deepEqual(
      details.map((d) => d.turns),
      [2, 2],
    );
    continue;
  }
  if (key === "SHARE") {
    assert.equal(kids.length, 5);
    assert.equal(
      details.filter((d) => d.role === "librarian" && d.turns === 1).length,
      4,
    );
    const writer = kids.find((k) => roles[k.h.id].category === "writing");
    const inputs = JSON.stringify(writer.get("user/message"));
    assert.doesNotMatch(inputs, /UNSELECTED_EVIDENCE|QA_PRIVATE_BLOCK/);
    const file = fs.readFileSync(join(home, "work", "share.md"), "utf8");
    for (const n of "1234") {
      const url = "https://source.example/" + n;
      assert.ok(inputs.includes(url) && file.includes(url));
    }
    assert.equal(writer.get("tool/call").length, 2);
    assert.ok(!JSON.stringify(get("tool/result")).includes("QA_PRIVATE_BLOCK"));
    continue;
  }
  if (["ASYNC", "SINGLE", "PROMISE", "STILL"].includes(key)) {
    assert.ok(
      kids.some((k) =>
        JSON.stringify(k.get("assistant/message")).includes("QA_PRIVATE_BLOCK"),
      ),
    );
    assert.ok(
      !JSON.stringify([get("tool/result"), messages]).includes(
        "QA_PRIVATE_BLOCK",
      ),
    );
    assert.equal(kids.filter((k) => k.turns === 2).length, 1, key);
    assert.ok(
      (JSON.stringify([messages, get("tool/result")]).match(
        /Verified source: docs\/example.md/g,
      )?.length ?? 0) === (key === "STILL" ? 0 : 1),
      key,
    );
    if (key !== "PROMISE") {
      assert.equal(kids.length, 1);
      assert.equal(reports.length, 0);
      continue;
    }
  }
  if (key === "BOTH") {
    assert.deepEqual(
      details.map((r) => r.turns),
      [2, 2],
    );
    assert.equal(
      JSON.stringify([messages, get("tool/result")]).match(
        /Verified source: docs\/example.md/g,
      )?.length,
      2,
    );
  }
  if (key === "DELTA") {
    assert.deepEqual(details.map((x) => x.role), ["explore"]);
    assert.equal(peak, 1);
    assert.equal(get("tool/call").length, 1);
    assert.match(JSON.stringify(messages), /Supplement the previous result only/);
  }
  if (key === "FOLD") {
    assert.equal(kids.length, 2);
    for (const child of kids) {
      const rows = child.get("tool/result");
      assert.equal(rows.length, 2);
      const [original, view] = rows.map((x) => x.message);
      assert.equal(original.id, view.id);
      assert.equal(child.get("compaction/prune").length, 1);
      assert.ok(original.content[0].text.length > 15000);
      assert.match(view.content[0].text, /JSON excerpts/);
      assert.equal(view.content[0].text.match(/QA_INDEX/g)?.length, 10);
      assert.ok(
        view.content[0].text.length < original.content[0].text.length / 2,
      );
    }
  }
  if (key === "PROMISE") {
    const recovered = kids.find((x) => x.turns === 2);
    const slow = kids.find((x) => x.turns === 1);
    assert.ok(
      recovered.end < slow.end,
      "missing report should recover before the slow sibling finishes",
    );
  }
  if (key === "CHAIN") {
    const oracle = kids.find((x) => roles[x.h.id].role === "oracle");
    const explore = kids.find((x) => roles[x.h.id].role === "explore");
    assert.ok(oracle.start >= explore.end);
    assert.match(
      JSON.stringify(oracle.get("user/message")),
      /Prior findings.*OMO_SMOKE/,
    );
  }
  if (key === "OFF") {
    assert.equal(kids.length + reports.length, 0);
    continue;
  }
  assert.ok(
    messages.some((m) =>
      m.content[0]?.text?.includes("ULW · This user turn only."),
    ),
  );
  if (["GAP", "EMPTY"].includes(key)) {
    assert.equal(reports.length, 0);
    assert.equal(kids.length, 0);
    assert.equal(get("tool/call").length, 0);
    assert.equal(get("request/header").length, 1);
    continue;
  }
  assert.equal(reports.length, 1);
  const tool = get("request/header")[0].header.tools.find(
    (t) => t.name === "subagent",
  );
  assert.match(tool.description, /Specialized codebase understanding agent/);
  assert.match(tool.description, /Selection_Gate/);
  assert.ok(
    JSON.stringify(get("system/message")).includes(
      "Check enabled specialists first",
    ),
  );
  const links = reports[0].content[0].text
    .split("\n")
    .slice(1)
    .map((x) => JSON.parse(x));
  assert.deepEqual(
    links.map((l) => l.session_id).sort(),
    details.map((x) => x.id).sort(),
  );
  assert.ok(
    links.every((l) => l.stopReason === "completed"),
    key + " " + JSON.stringify(links),
  );
  assert.equal(new Set(details.map((x) => x.label)).size, kids.length);
  assert.ok(kids.every((r) => r.h.delegationDepth === 1));
  assert.ok(kids.length > 0);
  if (["NEWS", "SLOTS", "MIX", "STACK", "SOURCES"].includes(key)) {
    assert.equal(get("tool/call").length, 1);
    const rendered = JSON.stringify(get("tool/result"));
    assert.ok(details.every((c) => rendered.includes(c.id)));
  }
  if (key === "STACK") {
    assert.ok(peak >= 2);
    assert.deepEqual(details.map((d) => d.category).sort(), [
      "deep",
      "quick",
      "visual-engineering",
    ]);
    const wd = join(home, "work");
    for (const r of kids) {
      const [call] = r.get("tool/call");
      assert.equal(call.name, "write");
      assert.deepEqual(roles[r.h.id].workScope.write_scopes, [
        JSON.parse(call.arguments).file_path,
      ]);
      assert.equal(r.get("tool/result")[0].message.isError, false);
    }
    const checks = spawnSync(
      process.execPath,
      ["--permission", "--allow-fs-read=" + wd, "contract.mjs"],
      { cwd: wd, env: {}, timeout: 5000, encoding: "utf8", windowsHide: true },
    );
    assert.equal(checks.status, 0, checks.stderr);
  } else if (key === "SOURCES") {
    assert.equal(peak, 2);
    assert.deepEqual(details.map((d) => d.role).sort(), [
      "explore",
      "librarian",
    ]);
    assert.ok(
      kids.every((r) => roles[r.h.id].workScope.write_scopes.length === 0),
    );
  } else if (key === "HISTORY") {
    assert.equal(kids.length, 4);
    assert.ok(details.every((r) => r.role === "explore"));
    for (const name of ["工作日志", "Codex", "OpenCode", "DSH"]) {
      assert.equal(
        details.filter((r) => r.label.includes(name + "取材")).length,
        1,
      );
    }
    assert.ok(peak >= 2);
    assert.match(
      JSON.stringify(messages),
      /Reference instant for relative dates/,
    );
  } else if (key === "NEWS") {
    assert.equal(kids.length, 4);
    assert.ok(
      details.every((r) => r.role === "librarian" && r.model === "omo-think"),
    );
  } else if (key === "ARCH") {
    assert.deepEqual(details.map((r) => r.role).sort(), [
      "explore",
      "explore",
      "metis",
      "oracle",
    ]);
  } else if (key === "SLOTS") {
    assert.equal(kids.length, 5);
    assert.equal(peak, 2);
  } else if (key === "MIX") {
    assert.match(
      details.find((r) => r.category === "writing").label,
      /^Sisyphus-Junior · Writing · /,
    );
    assert.deepEqual(details.map((r) => r.role).sort(), [
      "inspector",
      "metis",
      "sisyphus-junior",
    ]);
    assert.equal(
      details.find((r) => r.category === "writing").model,
      "gpt-5.5-omo-test",
    );
  } else if (key === "RETRY") {
    assert.equal(kids.length, 2);
    assert.deepEqual(details.map((r) => r.turns).sort(), [1, 2]);
    const repaired = kids.find((k) => k.turns === 2);
    assert.ok(
      links.some(
        (l) => l.session_id === repaired.h.id && l.findings === "OMO_SMOKE",
      ) ||
        get("tool/result").some(
          (r) =>
            JSON.stringify(r).includes(repaired.h.id) &&
            JSON.stringify(r).includes("OMO_SMOKE"),
        ),
    );
  } else if (key === "DUP") {
    assert.equal(kids.length, 2);
    assert.ok(
      get("tool/result").some(
        (m) => m.message.isError && JSON.stringify(m).includes("任务重复"),
      ),
    );
  } else if (key === "ONE") assert.equal(kids.length, 1);
  if (["NEWS", "ARCH"].includes(key)) assert.ok(peak >= 3);
}
assert.deepEqual(Object.keys(summary).sort(), [
  "ARCH",
  "ASYNC",
  "BOTH",
  "CHAIN",
  "DELTA",
  "DUP",
  "ECHO",
  "EMPTY",
  "FOLD",
  "GAP",
  "HISTORY",
  "LENGTH",
  "MIX",
  "NEWS",
  "OFF",
  "OFFICE",
  "ONE",
  "OWNER",
  "PARTITION",
  "PROMISE",
  "RETRY",
  "REVISION",
  "SHARE",
  "SINGLE",
  "SLOTS",
  "SOURCES",
  "STACK",
  "STILL",
]);
fs.writeFileSync(
  join(home, "wave.json"),
  JSON.stringify(summary, null, 2) + "\n",
);
