import test from "node:test";
import assert from "node:assert/strict";
import { declinesGoal, goalCreationPolicy } from "../src/host/goal-policy.ts";

test("respect explicit opt-outs with or without ULW and keyword creation", () => {
  for (const text of [
    "ulw 帮我重构，但这次不要创建 Goal。",
    "不要自动帮我新建一个 DSH 原生目标，直接回答。",
    "不用goal，解释一下",
    "本轮不创建 Goal",
    "别开目标模式",
    "禁止调用 `create_goal`",
    "Do not create a goal for this review.",
    "Proceed without a new Goal.",
    "Don't use `create_goal`.",
  ])
    assert.ok(declinesGoal(text), text);
});

test("goal requests, code, examples and file targets are not opt-outs", () => {
  for (const text of [
    "帮我创建 Goal，直到修复为止",
    "ulw 分析未完成的目标",
    "不要创建目标文件",
    "解释“不要创建 Goal”是什么意思",
    "翻译 `do not create a goal`",
    "分析以下内容\n```ts\n// 不需要创建 Goal\n```",
    "<system-reminder>no goal</system-reminder>继续验证",
  ])
    assert.equal(declinesGoal(text), false, text);
});

test("normal work uses judgment and ULW preserves parallel dispatch before goal creation", () => {
  const normal = goalCreationPolicy(false, false);
  assert.match(normal, /explicit choice first/);
  assert.match(normal, /routine lookups or single-step fixes directly/);
  assert.match(normal, /continuation across turns/);
  assert.doesNotMatch(normal, /ULW/);
  assert.match(goalCreationPolicy(false, true), /parallel dispatch first/);
  assert.match(goalCreationPolicy(true, true), /Do not call create_goal/);
  assert.equal(goalCreationPolicy(true, false), goalCreationPolicy(true, true));
});
