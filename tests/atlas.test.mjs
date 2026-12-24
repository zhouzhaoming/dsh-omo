import assert from "node:assert/strict";
import test from "node:test";
import { fallbackTitle, annotateFallback } from "../src/host/fallback-title.ts";
import {
  finalWaveState,
  shouldPauseForFinalWaveApproval,
  classifyFinalWaveVerdict,
  extractSinglePlanPath,
} from "../dist/upstream.js";
test("fallback labels replace the old route while native user titles stay pinned", () => {
  const selection = {
    provider: "local",
    model: "new",
    reasoningEffort: "high",
  };
  assert.equal(
    fallbackTitle("Test [fallback: a/b]", selection),
    "Test [fallback: local/new high]",
  );
  assert.equal(
    fallbackTitle("Test", { ...selection, model: "name]" }),
    undefined,
  );
  const session = { append: () => assert.fail("pinned user title changed") };
  annotateFallback(
    session,
    { get: () => ({ title: "Mine", source: { kind: "user" } }) },
    selection,
  );
});
test("pinned Atlas parser only counts top-level final reviewers after implementation", () => {
  const plan =
    "## TODOs\n- [x] 1. Task\n  - [ ] nested\n## Final Verification Wave\n- [ ] F1. Check\n- [ ] F2. Verify\n## Other\n- [ ] F4. Ignore";
  assert.deepEqual(finalWaveState(plan), {
    pendingFinalWaveTaskCount: 2,
    pendingImplementationTaskCount: 0,
  });
  const sessionState = {};
  const accept = () =>
    shouldPauseForFinalWaveApproval({
      planPath: plan,
      taskOutput: "VERDICT: APPROVE",
      sessionState,
    });
  assert.equal(accept(), false);
  assert.equal(accept(), true);
  assert.equal(
    classifyFinalWaveVerdict("VERDICT: REJECT, VERDICT: APPROVE"),
    "missing",
  );
});
test("Momus review subject must resolve to a single distinct plan", () => {
  const a = ".omo/plans/one.md",
    b = ".omo/plans/two.md";
  assert.equal(extractSinglePlanPath(a + " " + a), a);
  assert.equal(extractSinglePlanPath(a + " " + b), null);
  assert.equal(extractSinglePlanPath("unrelated.md"), null);
});
