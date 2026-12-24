import assert from "node:assert/strict";
import fs from "node:fs";
import { basename, resolve, join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
const home = resolve(process.argv[2]),
  dir = join(home, "sessions");
assert.match(basename(home), /^dsh-omo-qa-atlas-[a-f0-9]{8}$/);
const rows = fs
  .readFileSync(join(home, "fixture.jsonl"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map(JSON.parse);
const out = {},
  children = [];
for (const f of fs
  .readdirSync(dir, { recursive: true })
  .filter((f) => basename(f) === "session.v4.jsonl.zstd")) {
  const [header, ...ev] = zstdDecompressSync(fs.readFileSync(join(dir, f)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  assert.equal(header.cwd, join(home, "work"));
  const get = (t) => ev.filter((e) => e.type === t);
  const users = get("user/message"),
    tag = JSON.stringify(users).match(
      /OMO_TEST_(?:AUDIT|BOOT|VERDICT)_[A-Z]+/,
    )?.[0];
  assert.ok(tag);
  const key = tag.split("_").at(-1);
  const req = rows.filter((r) => r.tag === tag && r.omo);
  assert.ok(req.length > 0, tag);
  const env = [...new Set(req.map((x) => x.omo_env))];
  const turns = get("turn/end").map((e) => e.data.reason.kind);
  if (header.parentSession) {
    children.push({
      session: header.id,
      parent: header.parentSession,
      key,
      env,
      turns,
    });
    continue;
  }
  const tool = get("tool/result");
  const returned =
    users.find((e) => JSON.stringify(e.data).includes("OMO_TEST_RETURN_"))
      ?.seq ?? Infinity;
  const notices = users.filter(
    (e) => e.data.source?.summary === "OMO · Atlas 验收",
  );
  const settlements = users.filter(
    (e) => e.data.source?.kind === "subagent-settled",
  );
  const gate = ev
    .filter(
      (e) =>
        e.seq < returned &&
        (e.type === "tool/result" || notices.includes(e)) &&
        /VERIFICATION_REMINDER|BOULDER PAUSED|FINAL WAVE APPROVAL GATE/.test(
          JSON.stringify(e.data),
        ),
    )
    .at(-1);
  const texts = tool.map((e) =>
    e.data.message.content.map((b) => b.text).join(""),
  );
  const lastTitle = get("session/title").at(-1)?.data;
  out[key] = {
    session: header.id,
    env,
    turns,
    notices: notices.map((e) => {
      const text = JSON.stringify(e.data);
      if (text.includes("The last Atlas final review paused")) {
        assert.ok(e.seq > returned);
        return text.includes("All independent reviews passed")
          ? "resume-approval"
          : text.includes("A reviewer rejected")
            ? "resume-rejected"
            : "resume-missing";
      }
      assert.ok(
        settlements.some(
          (s) => s.seq < e.seq && s.data.source.stopReason === "completed",
        ),
      );
      return text.includes("FINAL WAVE APPROVAL GATE")
        ? "approval"
        : text.includes("FINAL REVIEW REJECTED")
          ? "rejected"
          : text.includes("FINAL REVIEW INCOMPLETE")
            ? "missing"
            : text.includes("Final review recorded")
              ? "waiting"
              : "unknown";
    }),
    settlements: settlements.map((e) => ({
      id: e.data.source.senderSessionId,
      reason: e.data.source.stopReason,
    })),
    command: get("command/done").map((e) => e.data.kind),
    titles: get("session/title")
      .filter((e) => e.data.title.includes("[fallback:"))
      .map((e) => e.data.title.split("[fallback: ").at(-1)),
    pinned:
      lastTitle?.title === "Pinned QA title" &&
      lastTitle.source.kind === "user",
    requests: req.map((r) => r.model),
    continuesAfter: gate
      ? users.filter(
          (e) =>
            e.seq > gate.seq &&
            e.seq < returned &&
            e.data.source?.summary === "OMO · 继续计划",
        ).length
      : 0,
    denied:
      texts.some((t) => t.includes("Final review paused")) &&
      !fs.existsSync(join(home, "work", "blocked-" + key + ".txt")),
    reminders: texts
      .filter((t) => t.includes("session_id:"))
      .map((t) => ({
        commit: t.includes("COMMIT ATOMIC UNIT"),
        verification: t.includes("VERIFICATION_REMINDER"),
        next: t.includes("STEP 7: PROCEED TO NEXT TASK")
          ? 7
          : t.includes("STEP 8: PROCEED TO NEXT TASK")
            ? 8
            : null,
        final: t.includes("FINAL WAVE APPROVAL GATE")
          ? "approval"
          : t.includes("FINAL REVIEW REJECTED")
            ? "rejected"
            : t.includes("FINAL REVIEW INCOMPLETE")
              ? "missing"
              : t.includes("Final review recorded")
                ? "waiting"
                : null,
        gate: t.includes("COMPLETION GATE"),
        resume: t.includes("subagent(") && t.includes('session_id="'),
      })),
  };
}
fs.writeFileSync(
  join(home, "atlas.json"),
  JSON.stringify({ data: out, children }, null, 2) + "\n",
);
assert.equal(Object.keys(out).length, 24);
assert.equal(children.length, 21);
for (const key of [
  "BGOK",
  "BGREJECT",
  "BGMISSING",
  "BGDISABLE",
  "BGFAIL",
  "BGPARTIAL",
  "BGCHANGED",
]) {
  const item = out[key];
  assert.deepEqual(item.command, ["success"], key);
  assert.equal(item.settlements.length, 1, key);
  assert.ok(
    children.some(
      (c) =>
        c.parent === item.session &&
        c.session === item.settlements[0].id &&
        c.key === key,
    ),
  );
  assert.equal(
    item.settlements[0].reason,
    key === "BGFAIL" ? "error" : "completed",
    key,
  );
}
for (const [key, decision] of Object.entries({
  BGOK: "approval",
  BGREJECT: "rejected",
  BGMISSING: "missing",
})) {
  assert.deepEqual(out[key].notices, [decision, "resume-" + decision], key);
  assert.deepEqual(
    out[key].turns,
    ["completed", "completed", "completed"],
    key,
  );
  assert.ok(out[key].denied, key);
  assert.equal(out[key].continuesAfter, 0, key);
}
assert.deepEqual(out.APPROVE.notices, ["resume-approval"]);
for (const key of ["BGFAIL", "BGDISABLE"])
  assert.deepEqual(out[key].notices, [], key);
for (const key of ["BGPARTIAL", "BGCHANGED"]) {
  assert.deepEqual(out[key].notices, ["waiting"]);
  assert.equal(
    out[key].reminders.at(-1).final,
    key === "BGPARTIAL" ? "approval" : "waiting",
  );
}
for (const key of [
  "COMMIT",
  "NOCOMMIT",
  "APPROVE",
  "REJECT",
  "MISSING",
  "DOUBLE",
  "DISABLE",
]) {
  const item = out[key];
  assert.deepEqual(item.command, ["success"], key);
  assert.deepEqual(
    item.turns,
    Array(key === "APPROVE" ? 3 : 2).fill("completed"),
    key,
  );
  assert.equal(item.reminders.length, key === "DOUBLE" ? 2 : 1, key);
}
for (const k of ["COMMIT", "NOCOMMIT"]) {
  const r = out[k].reminders[0];
  assert.ok(r.verification && r.gate && r.resume, k);
  assert.equal(r.commit, k === "COMMIT");
  assert.equal(r.next, k === "COMMIT" ? 8 : 7);
}
assert.ok(out.SOLO.reminders[0].verification && !out.SOLO.reminders[0].gate);
assert.ok(!out.DISABLE.reminders[0].verification);
for (const [k, expected] of Object.entries({
  APPROVE: "approval",
  REJECT: "rejected",
  MISSING: "missing",
})) {
  assert.equal(out[k].reminders[0].final, expected, k);
  assert.ok(out[k].denied, k);
  assert.equal(out[k].continuesAfter, 0, k);
}
assert.deepEqual(
  out.DOUBLE.reminders.map((x) => x.final),
  ["waiting", "approval"],
);
assert.equal(out.DOUBLE.continuesAfter, 0);
for (const k of ["TITLE", "TITLEOFF", "TITLEUSER"]) {
  assert.deepEqual(out[k].turns, ["error", "completed"]);
  assert.deepEqual(out[k].requests, ["omo-think", "gpt-5.5-omo-test"]);
  assert.deepEqual(
    out[k].titles,
    k === "TITLE" ? ["omo-fixture/gpt-5.5-omo-test medium]"] : [],
  );
}
assert.ok(out.TITLEUSER.pinned);
for (const key of ["ENV", "FORGE", "NOENV", "LIB", "LIBOFF", "OTHER", "SOLO"])
  assert.deepEqual(
    out[key].env,
    ["SOLO", "NOENV", "LIBOFF"].includes(key) ? [0] : [1],
    key,
  );
for (const c of children) {
  assert.deepEqual(c.env, c.key === "LIB" ? [1] : [0]);
  assert.equal(c.parent, out[c.key].session);
  assert.deepEqual(c.turns, [c.key === "BGFAIL" ? "error" : "completed"]);
}
for (const key of ["LIB", "LIBOFF", "OTHER"])
  assert.equal(children.filter((c) => c.key === key).length, 1);
console.log(
  "Verified native plan commands, verdicts, blocked writes, automatic titles and prompt environment",
  Object.keys(out).length,
  children.length,
);
