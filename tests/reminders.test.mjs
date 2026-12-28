import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(id, context, next) {
    return id === "@dsh-omo/upstream"
      ? {
          shortCircuit: true,
          url: new URL("../dist/upstream.js", import.meta.url).href,
        }
      : next(id, context);
  },
});
const { UsageReminders } = await import("../src/host/reminders.ts");
hooks.deregister();

const available = { canUseRole: () => true, canUseSkill: () => true };
function session(role = "sisyphus", context = available) {
  const reminders = new UsageReminders();
  const run = (tool = "read", disabled = []) =>
    reminders.observe("s", role, tool, disabled, context);
  const third = () => {
    assert.equal(run(), "");
    assert.equal(run(), "");
    return run();
  };
  return { reminders, run, third };
}

test("sidebar investigation reuses native skills on read three without fabricated examples", () => {
  const { reminders, run, third } = session();
  const known = new Set([
    "analyzing-docx-structure",
    "dsh-doc",
    "official-plugins",
  ]);
  reminders.begin(
    "s",
    "左侧的插件隐藏后为什么重启后，又显示出来了",
    false,
    (n) => known.has(n),
  );
  reminders.loaded("s", "dsh-doc");
  reminders.loaded("s", "official-plugins");
  const hint = third();
  assert.match(hint, /Category\+Skill Reminder/);
  assert.match(hint, /Explore/);
  assert.match(hint, /Reuse skills already loaded/);
  assert.match(hint, /Finish simple .* directly/);
  assert.doesNotMatch(
    hint,
    /Librarian|visual-engineering|analyzing-docx|dsh-doc|official-plugins|load_skills|task\(|subagent\(/,
  );
  assert.equal(run(), "");
  reminders.begin("s", "换个问题", false, () => false);
  assert.equal(third(), "");
});

test("only known, permitted, unloaded skill names can enter the hint", () => {
  const { reminders, third } = session("atlas", {
    ...available,
    canUseSkill: (n) => n !== "blocked",
  });
  const known = new Set(["playwright", "debugging", "blocked", "git-master"]);
  reminders.begin(
    "s",
    "用 Playwright 测试，复用 debugging、git-master、blocked。unknown-skill",
    false,
    (n) => known.has(n),
  );
  reminders.loaded("s", "debugging");
  reminders.loaded("s", "git");
  const hint = third();
  assert.match(hint, /playwright/);
  assert.doesNotMatch(hint, /debugging|git-master|blocked|unknown-skill/);
});

test("suggest a specialist once per channel, retaining the session cap", () => {
  const { run } = session("hephaestus");
  const hint = run("web_search");
  assert.match(hint, /Librarian/);
  assert.doesNotMatch(hint, /Explore|subagent\(/);
  assert.equal(run("web_fetch"), "");
  assert.equal(run("mcp__context7__query-docs"), "");
  assert.match(run("grep"), /Explore/);
  assert.equal(run("glob"), "");
  const local = session().run("glob");
  assert.match(local, /Explore/);
  assert.doesNotMatch(local, /Librarian/);
});

test("parallel local searches do not echo the same reminder into the next context", () => {
  const { run } = session();
  assert.match(run("glob"), /Agent Usage Reminder/);
  assert.equal(run("glob"), "");
  const third = run("read");
  assert.match(third, /Category\+Skill Reminder/);
  assert.doesNotMatch(third, /Explore|Agent Usage Reminder/);
});

test("no skill lookup guidance when the skill tool is unavailable", () => {
  const { reminders, third } = session("atlas", { canUseRole: () => true });
  reminders.begin("s", "use playwright", false, () => true);
  assert.doesNotMatch(third(), /playwright|skill catalog/);
});

test("request evidence expires while session counters persist", () => {
  const { reminders, run } = session();
  reminders.begin("s", "stale-skill", false, () => true);
  reminders.loaded("s", "stale-skill");
  run("web_search");
  run();
  reminders.begin("s", "仅限本地", true, () => false);
  assert.equal(run("web_fetch"), "");
  assert.equal(run("edit"), "");
  const hint = run("write");
  assert.match(hint, /current DSH skill catalog/);
  assert.doesNotMatch(hint, /Explore|Librarian|stale-skill|Reuse skills/);
});

test("disabled hooks, unavailable roles and prior delegation suppress recommendations", () => {
  const { reminders, run, third } = session("sisyphus", {
    ...available,
    canUseRole: () => false,
  });
  assert.equal(run("web_search"), "");
  assert.equal(run("grep"), "");
  run();
  assert.doesNotMatch(run(), /Explore|Librarian/);
  reminders.delegate("s");
  assert.equal(third(), "");
  reminders.clear("s");
  assert.match(third(), /Category\+Skill Reminder/);
  const other = session();
  for (let i = 0; i < 4; i++)
    assert.equal(
      other.run("glob", ["agent-usage-reminder", "category-skill-reminder"]),
      "",
    );
  other.reminders.delegate("s");
  assert.equal(other.run("glob"), "");
  assert.equal(other.third(), "");
});
