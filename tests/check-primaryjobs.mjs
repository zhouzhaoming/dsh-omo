// Verify the real DSH execution trace and side effects independently of the scripted model.
import assert from "node:assert/strict";
import { basename, join, resolve } from "node:path";
import { existsSync, writeFileSync } from "node:fs";
import { models, primaryRecords } from "./primary-records.mjs";
import cases from "./primary-cases.json" with { type: "json" };

const home = resolve(process.argv[2]);
const kind = /^dsh-omo-qa-(primaryjobs|keys)-[0-9a-f]{8}$/.exec(
  basename(home),
)?.[1];
assert.ok(kind);
const web = kind === "keys";
const jobs = web ? cases.ui : cases.cli;
const { read, sessions, records, roles } = primaryRecords(home);
const role = read("role.txt").trim().toUpperCase();
assert.ok(Object.hasOwn(models, role));
const planning = !web && role === "PROMETHEUS";
const waiting = !web && role === "ATLAS";
const review = web && ["PROMETHEUS", "ATLAS"].includes(role);
const editable = !planning && !waiting;
const executor = role === "PROMETHEUS" ? "SISYPHUS" : role;
const work = web ? "work/deepseek-harness/default-workspace" : "work";
const roots = sessions.filter((s) => !s.header.parentSession);
const denied = {
  MISSING: /cannot read.*missing-release/,
  NOSKILL: /qa-missing-skill.*unknown/,
  GUARD: /Cannot overwrite.*before reading/,
  BADROLE: /disabled.*removed-auditor/,
  NOCLASS: /disabled category.*legacy-quick/,
  AMBIGUOUS: /exactly one enabled/,
};
const routes = {
  ORACLE: ["oracle"],
  METIS: ["metis"],
  MOMUS: ["momus"],
  CUSTOM: ["access-review"],
  VISUAL: ["visual-engineering"],
  DOC: ["writing"],
  PARALLEL: ["explore", "librarian"],
  RESUME: ["explore"],
  SKILLCHILD: ["explore"],
  AUDIT: ["explore"],
  EXTERNAL: ["librarian"],
  DESIGN: ["oracle"],
  SPLIT: ["explore", "librarian"],
  AUTHOR: ["writing"],
};
// Distinguish a blocked action, an allowed read and an attempted invalid assignment.
const rw = editable ? ["write", "read"] : [];
const calls = {
  INVOICE: ["read"],
  RANGE: ["read"],
  GLOB: ["glob"],
  GREP: ["grep"],
  MISSING: ["read"],
  MULTI: ["read", "read"],
  UNICODE: ["read"],
  CSV: ["read"],
  JSON: ["read"],
  GOAL: ["get_goal"],
  SKILL: ["skill"],
  NOSKILL: ["skill"],
  NOTE: rw,
  FIX: editable ? ["read", "edit"] : ["read"],
  REPLACE: editable ? ["read", "write"] : ["read"],
  GUARD: editable ? ["write"] : [],
  PATCH: editable ? ["apply_patch"] : [],
  JSONOUT: rw,
  SOURCE: ["read"],
  MARKDOWN: rw,
  MODULE: rw,
  SETTINGS: rw,
  CHECK: ["todo_write", "read", "todo_write"],
};
const evidence = {
  INVOICE: /INV-2026-0042/,
  RANGE: /2: E429/,
  GLOB: /stage\.env\.example/,
  GREP: /MAX_RETRIES = 3/,
  MULTI: /timeout=20.*timeout=60/s,
  UNICODE: /2026-01-15/,
  CSV: /A,20.*B,35/s,
  JSON: /"orderStatus":"open"/,
  GOAL: /"goal":null/,
  SKILL: /skill_content name="git-master"/,
  NOTE: /部署前检查配置/,
  FIX: /price - fee/,
  REPLACE: /V1/,
  JSONOUT: /"level":"info"/,
  SOURCE: /CHANNEL=stable/,
  CHECK: /1 in progress.*ACCEPTANCE_READY.*1 completed/s,
  MARKDOWN: /版本摘要/,
  MODULE: /toLowerCase/,
  SETTINGS: /"debug":false/,
};
const output = {
  NOTE: ["handover.md", "# 交接\n\n部署前检查配置。"],
  FIX: [
    "shipping.js",
    "module.exports = (price,fee) => price + fee;",
    "module.exports = (price,fee) => price - fee;",
  ],
  REPLACE: ["announcement.txt", "V2 发布完成", "V1"],
  GUARD: ["archive.md", "ORIGINAL", "ORIGINAL"],
  PATCH: ["version.ts", 'export const version = "1.0";'],
  JSONOUT: ["logging.json", '{"level":"info"}'],
  DOC: ["onboarding.md", "# 入职指南\n\n先核对开发环境。"],
  MARKDOWN: ["changes.md", "# 版本摘要\n\n已校正发布配置。"],
  MODULE: [
    "normalize.mjs",
    "export const normalize = s => s.trim().toLowerCase();",
  ],
  SETTINGS: ["demo.json", '{"debug":false}'],
  AUTHOR: ["service-guide.md", "# 服务交接\n\n检查配置和运行状态。"],
};

function verifyActions(s, tools, error, turns = 1) {
  const { get } = s;
  assert.deepEqual(
    get("turn/end").map((t) => t.reason.kind),
    Array(turns).fill("completed"),
  );
  assert.equal(get("goal/change").length, 0);
  const invoked = get("tool/call");
  const receipts = get("tool/result");
  assert.deepEqual(
    invoked.map((t) => t.name),
    tools,
  );
  assert.equal(receipts.length, invoked.length);
  return receipts
    .map(({ message }, i) => {
      assert.equal(invoked[i].callId, message.toolCallId);
      const text = message.content[0].text;
      const reject = error && i === tools.length - 1;
      assert.equal(
        !!message.isError,
        !!reject,
        "unexpected tool status for " + tools[i],
      );
      if (reject) assert.match(text, error);
      if (tools[i] === "exit_plan_mode") assert.match(text, /^Plan approved/);
      if (tools[i] === "subagent" && !reject)
        assert.match(text, /"stopReason":"completed"/);
      return text;
    })
    .join("\n");
}

function check(action, request) {
  const found = roots.filter((s) => s.user.includes(request));
  assert.equal(found.length, 1, "expected a unique matching session");
  const [root] = found;
  assert.equal(roles[root.header.id].role, executor.toLowerCase());
  const children = sessions.filter(
    (s) => s.header.parentSession === root.header.id,
  );
  const targets = waiting ? [] : (routes[action] ?? []);
  const steps =
    calls[action] ??
    (waiting ? [] : Array(action === "RESUME" ? 2 : 1).fill("subagent"));
  const tools = review ? ["exit_plan_mode", ...steps] : steps;
  const text = verifyActions(root, tools, denied[action]);
  if (evidence[action] && steps.length) assert.match(text, evidence[action]);
  if (action === "RANGE") assert.doesNotMatch(text, /1: first|3: third/);
  const rows = records("OMO_TEST_DSH_JOB_" + action);
  if (action === "NOTE" && editable) {
    // The fixture tries to finish after writing. The one native verification
    // reminder must lead to a readback, never a second write or another loop.
    const reminders = root
      .get("user/message")
      .filter(
        (m) =>
          m.source?.kind === "dsh-omo" &&
          m.content[0].text.startsWith(
            "Check the saved document and key sources once",
          ),
      );
    assert.equal(reminders.length, 1);
    assert.deepEqual(
      rows.map((r) => r.tool_call),
      ["write", null, "read", null],
    );
  } else {
    assert.deepEqual(
      rows.map((r) => r.tool_call),
      [...tools, null],
    );
  }
  for (const [i, row] of rows.entries()) {
    const plan = planning || (review && i === 0);
    const active = plan ? "PROMETHEUS" : executor;
    assert.deepEqual([row.model, row.effort], models[active]);
    assert.deepEqual(row.role_markers, ["QA_LEAD_" + active]);
    assert.equal(row.plan, plan);
    assert.equal(row.planner, plan);
    assert.equal(row.waiting, waiting);
    assert.equal(row.approved, review && i > 0);
    assert.equal(row.atlas, web && active === "ATLAS");
    if (waiting || plan) {
      for (const t of [
        "edit",
        "write",
        "apply_patch",
        "pwsh",
        "bash",
        "create_goal",
      ])
        assert.ok(!row.tools.includes(t), "review leaked " + t);
      if (waiting) assert.ok(!row.tools.includes("subagent"));
    }
  }
  if (output[action]) {
    const [file, changed, original] = output[action];
    const actual = existsSync(join(home, work, file))
      ? read(work, file).replaceAll("\r", "").trim()
      : undefined;
    assert.equal(actual, editable ? changed : original, file);
  }
  assert.equal(children.length, targets.length, "unexpected child count");
  for (const target of targets) {
    const category = ["writing", "visual-engineering"].includes(target)
      ? target
      : undefined;
    const match = children.filter(
      (s) =>
        roles[s.header.id].role === (category ? "sisyphus-junior" : target),
    );
    assert.equal(match.length, 1, target);
    const [child] = match;
    const saved = roles[child.header.id];
    assert.equal(saved.category, category);
    assert.equal(saved.parent, root.header.id);
    assert.equal(child.header.delegationDepth, 1);
    assert.equal(!!saved.planningChild, planning);
    if (action === "SKILLCHILD")
      assert.deepEqual(saved.loadedSkills, ["git-master"]);
    const writes = editable && category === "writing";
    verifyActions(
      child,
      writes ? ["write"] : [],
      null,
      action === "RESUME" ? 2 : 1,
    );
    const suffix =
      targets.length < 2 ? "" : target === "explore" ? "_CODE" : "_DOCS";
    assert.equal(child.tag, "OMO_TEST_DSH_JOBKID_" + action + suffix);
    const responses = records(child.tag);
    if (action === "RESUME")
      responses.push(...records("OMO_TEST_DSH_JOBKID_FOLLOW"));
    for (const row of responses) {
      assert.deepEqual([row.model, row.effort], ["omo-fixture", null]);
      assert.equal(row.consult, planning);
      if (planning || ["explore", "librarian"].includes(target))
        assert.ok(
          !row.tools.some((n) =>
            ["write", "edit", "apply_patch", "subagent"].includes(n),
          ),
        );
    }
  }
  return {
    role,
    action,
    tools,
    targets,
    review,
    executor: planning ? "PROMETHEUS" : executor,
    outcome: !steps.length ? "hidden" : denied[action] ? "denied" : "completed",
  };
}

const results = [],
  failures = [];
for (const [action, request] of Object.entries(jobs)) {
  try {
    results.push(check(action, request));
  } catch (e) {
    failures.push({ role, action, reason: e.message.split("\n")[0] });
    console.error(role, action, e.stack.slice(0, 270));
  }
}
const children = sessions.length - roots.length;
writeFileSync(
  join(home, "primary-report.json"),
  JSON.stringify(
    { roots: roots.length, children, results, failures },
    null,
    2,
  ) + "\n",
);
console.log(
  role,
  results.length,
  "passed,",
  failures.length,
  "failed,",
  roots.length,
  "roots,",
  children,
  "children",
);
assert.equal(roots.length, web ? 10 : 30);
assert.equal(children, web ? 6 : waiting ? 0 : 10);
assert.equal(failures.length, 0);
