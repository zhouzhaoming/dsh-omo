// Behavioral ports of OmO 47bb0e9d, packages/omo-opencode/src.
// The DSH host supplies models, tools, review decisions and task persistence.
import test from "node:test";
import assert from "node:assert/strict";
import { rolePrompt } from "../dist/upstream.js";
import { MAIN_ROLES, primaryRole, auxiliaryRole } from "../src/config.ts";
import { approvedPlan, planIndex } from "../src/host/native-plan.ts";
import { pendingPlanTool, checkPlanningWrite } from "../src/host/policy.ts";
import { scopedTools } from "../src/host/tool-pool.ts";

const available = [
  "explore",
  "oracle",
  "librarian",
  "momus",
  "metis",
  "custom-audit",
].map((name) => ({
  name,
  description: "QA " + name,
  metadata: {
    category: "utility",
    cost: "CHEAP",
    triggers: [{ domain: "QA", trigger: "QA_ROUTE_" + name }],
    useWhen: ["USE_CASE_" + name],
    avoidWhen: ["AVOID_CASE_" + name],
  },
}));
const settings = { roles: {}, categories: {} };

// agents/sisyphus-agent-factory, hephaestus/agent and atlas/prompt-routing.
for (const role of MAIN_ROLES) {
  test("Primary role is explicit and can be disabled: " + role, () => {
    assert.ok(primaryRole(settings, role));
    assert.equal(auxiliaryRole(settings, role), false);
    assert.equal(
      primaryRole({ ...settings, roles: { [role]: { disabled: true } } }, role),
      false,
    );
  });
  for (const id of [
    "gpt-6.2-sol-reverse",
    "deepseek-v4-flash",
    "GLM-5.3-Flash",
  ]) {
    test(role + " renders the current model once: " + id, () => {
      const body = rolePrompt(role, "fixture/" + id);
      const headers = [...body.matchAll(/^Model: (\{[^\n]+\})/gm)].map((m) =>
        JSON.parse(m[1]),
      );
      assert.deepEqual(headers, [
        { provider: "fixture", id, preset: "universal" },
      ]);
      assert.doesNotMatch(
        body,
        /\{(?:CATEGORY_SECTION|AGENT_SECTION|DECISION_MATRIX|SKILLS_SECTION|CATEGORY_SKILLS_DELEGATION_GUIDE)\}/,
      );
    });
  }
}

// agents/hephaestus/delegation-table-contract
for (const role of ["sisyphus", "hephaestus"]) {
  test(role + " publishes only its available delegation rows", () => {
    const body = rolePrompt(role, "qa/local", available);
    const section = body.split("### Delegation Table:")[1]?.split("\n### ")[0];
    assert.ok(section);
    const names = [...section.matchAll(/→ \x60([^\x60]+)\x60/g)]
      .map((m) => m[1])
      .sort();
    assert.deepEqual(
      names,
      role === "sisyphus"
        ? available.map((x) => x.name).sort()
        : ["explore", "librarian", "oracle"],
    );
    const without = rolePrompt(
      role,
      "qa/local",
      available.filter((a) => a.name !== "oracle"),
    );
    for (const marker of [
      "USE_CASE_oracle",
      "AVOID_CASE_oracle",
      "QA_ROUTE_oracle",
    ]) {
      assert.ok(body.includes(marker), marker);
      assert.ok(!without.includes(marker), marker);
    }
  });
  for (const taskSystem of [true, false]) {
    test(
      role +
        " respects the selected tracking tools: " +
        (taskSystem ? "board" : "todos"),
      () => {
        const body = rolePrompt(
          role,
          "qa/local",
          available,
          [],
          [],
          [],
          undefined,
          true,
          taskSystem,
        );
        assert.equal(body.includes("todowrite"), !taskSystem);
        // OmO's default Sisyphus and GPT Hephaestus factories spell these
        // differently. The native suite checks both reach team_task_*.
        const [create, update] =
          role === "sisyphus"
            ? ["TaskCreate", "TaskUpdate"]
            : ["task_create", "task_update"];
        assert.equal(body.includes(create), taskSystem);
        assert.equal(body.includes(update), taskSystem);
      },
    );
  }
}
// DSH defaults to accepting native model choices. Strict mode is opt-in.
for (const model of [
  "amazon-bedrock/openai.gpt-5.4",
  "bedrock/us.openai.gpt-5.4",
  "vendor/gpt-5.3-codex",
  "vendor/gpt-5.6",
  "rt-openai/gpt-6.2-sol-reverse",
]) {
  test("Hephaestus strict mode preserves supported model " + model, () => {
    const body = rolePrompt(
      "hephaestus",
      model,
      [],
      [],
      [],
      [],
      undefined,
      false,
    );
    assert.ok(body.includes(model.split("/").at(-1)));
  });
}
for (const model of [
  "host/gpt",
  "host/gpt-4.1",
  "host/GLM-5.3-Flash",
  "host/deepseek-v4-flash",
]) {
  test(
    "Hephaestus strict mode rejects " + model + " without altering the default",
    () => {
      assert.throws(
        () => rolePrompt("hephaestus", model, [], [], [], [], undefined, false),
        /Hephaestus/,
      );
      assert.ok(
        rolePrompt("hephaestus", model).includes(model.split("/").at(-1)),
      );
    },
  );
}

// hooks/prometheus-md-only: DSH review uses exit_plan_mode. There are no
// plan-file exceptions, so the policy must deny the tool before reading paths.
for (const name of [
  "write",
  "edit",
  "apply_patch",
  "multiedit",
  "lsp_rename",
  "pwsh",
  "bash",
  "create_goal",
  "workflow",
  "job_kill",
]) {
  test("Planning and pending Atlas block " + name, () => {
    assert.ok(checkPlanningWrite(name));
    assert.equal(pendingPlanTool(name), false);
  });
}
test("Only the planner can submit a draft or delegate read-only research", () => {
  for (const t of ["subagent", "exit_plan_mode"]) {
    assert.equal(checkPlanningWrite(t), undefined);
    assert.equal(pendingPlanTool(t), false);
  }
  for (const t of ["get_goal", "read", "grep", "glob", "ask_user_question"]) {
    assert.equal(checkPlanningWrite(t), undefined);
    assert.equal(pendingPlanTool(t), true);
  }
});
test("Review-hidden tools do not consume a slot when the tool cap is one", () => {
  const visible = new Set();
  const pool = scopedTools(
    (t) => {
      visible.add(t.name);
      return () => visible.delete(t.name);
    },
    1,
    (entries, n) => {
      for (const key of Object.keys(entries).slice(n)) delete entries[key];
    },
    (name) => !pendingPlanTool(name),
  );
  pool.add({ name: "subagent" });
  pool.add({ name: "read" });
  pool.mount();
  try {
    assert.deepEqual([...visible], ["read"]);
  } finally {
    pool.dispose();
  }
  assert.equal(visible.size, 0);
});

// hooks/atlas/{final-wave-approval-gate, idle-event-lineage}. User review is
// authoritative. A reviewer verdict, earlier turn or inherited result cannot approve work.
const active = { seq: 1, type: "plan/mode", data: { active: true } };
const exit = { seq: 4, type: "plan/mode", data: { active: false } };
const proposal = {
  seq: 2,
  type: "tool/call",
  data: {
    name: "exit_plan_mode",
    callId: "review",
    arguments: { plan: "# Plan\n\n- [ ] Step" },
  },
};
const approval =
  "Plan approved — plan mode exited; carry out the plan starting with your next step.";
function receipt(text, error = false, from = [2]) {
  return {
    seq: 3,
    type: "tool/result",
    sourceEventSeqs: from,
    data: {
      message: {
        toolCallId: "review",
        isError: error,
        content: [{ type: "text", text }],
      },
    },
  };
}
const fold = (events, inherited = 0) =>
  events.reduce(planIndex.apply, planIndex.init({}, inherited));
for (const [label, decision] of [
  ["reviewer verdict", receipt("APPROVE")],
  ["rejection", receipt("REJECT")],
  ["failed approval", receipt(approval, true)],
  ["different call", receipt(approval, false, [1])],
  ["ambiguous origin", receipt(approval, false, [2, 7])],
]) {
  test("Atlas waits for native approval on " + label, () => {
    assert.equal(
      approvedPlan(fold([active, proposal, decision, exit])),
      undefined,
    );
  });
}
test("Atlas restores only a confirmed approval in the original review epoch", () => {
  const history = [active, proposal, receipt(approval), exit];
  const state = fold(history);
  assert.equal(approvedPlan(state)?.id, "review");
  assert.equal(approvedPlan(fold(history, 5)), undefined);
  assert.equal(
    approvedPlan(fold([...history, { ...active, seq: 5 }])),
    undefined,
  );
  assert.equal(approvedPlan(fold(history.slice(0, -1))), undefined);
});
