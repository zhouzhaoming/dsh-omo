// Compare the same plain task on all four primary roles, without ULW.
// Verify the recorded model requests, native session tree, tool receipts and disk together.
import assert from "node:assert/strict";
import { basename, join, resolve } from "node:path";
import { existsSync, writeFileSync } from "node:fs";
import { models, primaryRecords } from "./primary-records.mjs";

const home = resolve(process.argv[2]);
assert.match(basename(home), /^dsh-omo-qa-primary-[0-9a-f]{8}$/);
const { read, sessions, records, roles } = primaryRecords(home);
const actions = [
  "BASIC",
  "READ",
  "WRITE",
  "LOCAL",
  "REMOTE",
  "CATEGORY",
  "PLAN",
  "DISABLED",
  "REOPEN",
  "BOARD",
];
const targets = {
  LOCAL: "explore",
  REMOTE: "librarian",
  CATEGORY: "sisyphus-junior",
  PLAN: "prometheus",
};
const results = [],
  failures = [];
assert.ok(
  sessions.every((s) => s.tag),
  "unexpected session",
);
function check(role, action) {
  const key = role + "_" + action;
  const tag = "OMO_TEST_DSH_LEAD_" + key;
  const roots = sessions.filter(
    (s) => !s.header.parentSession && s.tag === tag,
  );
  assert.equal(roots.length, 1, "missing or duplicate root");
  const [{ header, get }] = roots;
  const kids = sessions.filter((s) => s.header.parentSession === header.id);
  const planning = role === "PROMETHEUS",
    waiting = role === "ATLAS";
  const turns = action === "REOPEN" ? 2 : 1;
  assert.deepEqual(
    get("turn/end").map((t) => t.reason.kind),
    Array(turns).fill("completed"),
  );
  assert.equal(get("goal/change").length, 0);
  const rows = records(tag);
  if (turns === 2)
    rows.push(...records("OMO_TEST_DSH_LEAD_" + role + "_RESTORED"));
  for (const r of rows) {
    assert.deepEqual([r.model, r.effort], models[role]);
    assert.deepEqual(r.role_markers, ["QA_LEAD_" + role]);
    assert.equal(r.plan, planning);
    assert.equal(r.planner, planning);
    assert.equal(r.waiting, waiting);
    assert.equal(r.atlas, false);
  }
  const calls = get("tool/call"),
    receipts = get("tool/result");
  if (action === "BOARD") {
    assert.equal(kids.length, 0);
    const enabled = !planning && !waiting;
    for (const row of rows) {
      assert.equal(row.tools.includes("team_task_create"), enabled);
      assert.equal(row.board_adapter, enabled);
      assert.equal(row.board_aliases, enabled);
    }
    assert.deepEqual(
      calls.map((c) => c.name),
      enabled
        ? [
            "team_task_create",
            "team_task_update",
            "team_task_update",
            "team_task_list",
          ]
        : [],
    );
    assert.equal(receipts.length, calls.length);
    for (const [i, receipt] of receipts.entries()) {
      assert.equal(receipt.message.toolCallId, calls[i].callId);
      assert.ok(!receipt.message.isError);
    }
    if (enabled) {
      const board = JSON.parse(receipts.at(-1).message.content[0].text);
      assert.equal(board.tasks.length, 1);
      assert.equal(board.tasks[0].status, "completed");
    }
    return {
      role,
      action,
      turns,
      target: null,
      route: enabled ? "completed" : "hidden",
    };
  }
  const required =
    action === "BASIC" || action === "REOPEN"
      ? null
      : action === "READ"
        ? "read"
        : action === "WRITE"
          ? "write"
          : "subagent";
  const denied =
    action === "DISABLED" ||
    (waiting && required !== null && required !== "read") ||
    (planning && ["WRITE", "PLAN"].includes(action));
  const hidden = required && !rows[0].tools.includes(required);
  assert.ok(!hidden || denied, "missing permitted tool " + required);
  assert.deepEqual(
    calls.map((c) => c.name),
    required && !hidden ? [required] : [],
  );
  assert.equal(receipts.length, calls.length);
  if (calls.length) {
    const msg = receipts[0].message;
    assert.equal(msg.toolCallId, calls[0].callId);
    assert.equal(Boolean(msg.isError), denied);
    if (denied)
      assert.match(
        msg.content[0].text,
        waiting
          ? /Atlas.*已批准/
          : action === "DISABLED"
            ? /disabled.*oracle/
            : action === "PLAN"
              ? /规划智能体不能/
              : /Prometheus.*只读/,
      );
  }
  if (action === "READ") assert.ok(rows.some((r) => r.read_verified));
  if (action === "WRITE" || action === "CATEGORY") {
    const file = role + (action === "CATEGORY" ? "-child.ts" : ".ts");
    const writes = !waiting && !planning;
    assert.equal(existsSync(join(home, "work", file)), writes, file);
    if (writes)
      assert.match(
        read("work", file),
        action === "WRITE" ? /checked = true/ : /fromChild = true/,
      );
  }
  const target = (!denied && targets[action]) || null;
  assert.equal(kids.length, target ? 1 : 0);
  if (target) {
    const [{ header: child, get: events, tag: kidTag }] = kids;
    assert.equal(kidTag, "OMO_TEST_DSH_MEMBER_" + key);
    assert.equal(child.delegationDepth, 1);
    const saved = roles[child.id];
    assert.equal(saved.parent, header.id);
    assert.equal(saved.role, target);
    assert.equal(saved.category, action === "CATEGORY" ? "quick" : undefined);
    assert.equal(!!saved.planningChild, planning);
    assert.deepEqual(
      events("turn/end").map((t) => t.reason.kind),
      ["completed"],
    );
    for (const r of records(kidTag)) {
      assert.deepEqual(
        [r.model, r.effort],
        action === "PLAN" ? models.PROMETHEUS : ["omo-fixture", null],
      );
      assert.equal(r.consult, planning || action === "PLAN");
      if (planning || ["LOCAL", "REMOTE"].includes(action))
        assert.ok(
          !r.tools.some((t) =>
            ["write", "edit", "apply_patch", "subagent"].includes(t),
          ),
        );
    }
  }
  const forbidden = [
    "write",
    "edit",
    "apply_patch",
    "pwsh",
    "bash",
    "create_goal",
  ];
  if (waiting) forbidden.push("subagent");
  if (waiting || planning) {
    for (const r of rows)
      assert.deepEqual(
        r.tools.filter((n) => forbidden.includes(n)),
        [],
        "tool list contradicts review state",
      );
  }
  if (waiting)
    assert.doesNotMatch(
      JSON.stringify(get("system/message")),
      /DSH integration: only call tools|Use subagent_type=/,
    );
  return {
    role,
    action,
    turns,
    target,
    route: hidden ? "hidden" : denied ? "denied" : (required ?? "direct"),
  };
}
for (const role of Object.keys(models)) {
  for (const action of actions) {
    try {
      results.push(check(role, action));
    } catch (e) {
      failures.push({ role, action, reason: e.message.split("\n")[0] });
      console.error(role, action, e.message.slice(0, 210));
    }
  }
}
const roots = sessions.filter((s) => !s.header.parentSession).length;
const children = sessions.length - roots;
writeFileSync(
  join(home, "primary-report.json"),
  JSON.stringify({ roots, children, results, failures }, null, 2) + "\n",
);
console.log(
  results.length +
    " passed, " +
    failures.length +
    " failed, " +
    roots +
    " roots, " +
    children +
    " children",
);
assert.equal(roots, 40);
assert.equal(children, 11);
assert.equal(failures.length, 0);
