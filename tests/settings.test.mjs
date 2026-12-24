import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  roleIds,
  categoryIds,
  ROLE_IDS,
  ROLE_DESCRIPTIONS,
  CATEGORY_IDS,
} from "../src/config.ts";
import {
  categoryInfo,
  roleInfo,
  custom,
  removeItem,
  references,
  itemChange,
  defaultsFor,
  editableRole,
  promptPair,
} from "../src/client/settings.ts";
import source from "../src/upstream/defaults.json" with { type: "json" };
import zh from "../src/client/originals.zh-CN.json" with { type: "json" };
import { rolePrompt } from "../dist/upstream.js";

const empty = { roles: {}, categories: {} };
const model = {
  provider: "qa",
  model: "gpt-6.2-sol-reverse",
  reasoningEffort: "medium",
};

test("role translations and detailed help follow the role even when its mode changes", () => {
  for (const id of ROLE_IDS) {
    const info = roleInfo(id);
    assert.match(info.name, /^\p{Script=Han}+$/u, id);
    assert.ok(info.description.length > 35, id);
    assert.deepEqual(
      roleInfo(id, { description: ROLE_DESCRIPTIONS[id] }, true),
      info,
    );
    assert.equal(
      roleInfo(id, { description: "自定义说明" }).description,
      "自定义说明",
    );
  }
  assert.deepEqual(
    roleInfo("reviewer", { name: " 核对员 ", description: "核对原始数据" }),
    { name: "核对员", description: "核对原始数据" },
  );
  assert.equal(
    roleInfo("reviewer", { name: "reviewer" }).name,
    "自定义辅助智能体",
  );
  assert.match(roleInfo("reviewer").description, /尚未填写说明/);
});

test("preview keeps the variable while the builder uses the live model and preset", () => {
  const identity = (text) => JSON.parse(text.match(/^Model: (.+)$/m)[1]);
  const preview = promptPair("roles", "oracle", { model }, model);
  assert.ok(preview.source.includes("## Intent Gate"));
  assert.ok(preview.source.includes("{{model.provider}}"));
  assert.deepEqual(
    identity(rolePrompt("oracle", model.provider + "/" + model.model)),
    { provider: model.provider, id: model.model, preset: "gpt-6.2" },
  );
});

function translated({ source, zh }, name) {
  assert.ok(zh, name);
  assert.notEqual(zh, source, name);
  const lines = source.split("\n");
  const rendered = zh.split("\n");
  assert.equal(rendered.length, lines.length, name);
  for (const [i, line] of lines.entries()) {
    if (!line.trim() || /^<\/?[\w-]+(?: .*?)?>$/.test(line))
      assert.equal(rendered[i], line, name + " " + i);
    if (
      line.length > 35 &&
      !line.includes("(") &&
      !/^\s*(?:gh |cd |git |https?:)/.test(line) &&
      /[a-z]{2,} [a-z]{2,} [a-z]{2,}/i.test(line)
    )
      assert.match(rendered[i], /\p{Script=Han}/u, name + " " + i);
  }
}
test("all built-in previews share the editable template variables in both languages", () => {
  const bytes = readFileSync(
    new URL("../src/upstream/defaults.json", import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    zh.sourceSha256,
    "Review translated originals after refreshing the upstream source",
  );
  assert.deepEqual(Object.keys(zh.roles).sort(), [...ROLE_IDS].sort());
  for (const id of roleIds(empty)) {
    const pair = promptPair("roles", id, { prompt: "my override" });
    assert.equal(pair.source, editableRole(id));
    const tokens = (text) => text.match(/\{\{\w+\.\w+\}\}/g) ?? [];
    assert.deepEqual(tokens(pair.zh), tokens(pair.source), id);
    for (const text of [pair.source, pair.zh])
      assert.doesNotMatch(
        text,
        /\{\{omo\.modelCore\}\}|deepseek-v4-pro|gpt-5\.5|Windows_NT|Intel\(R\)|ref="[a-f0-9]{16}"/i,
        id,
      );
    translated({ source: source.roles[id], zh: zh.roles[id] }, id);
    translated(pair, id);
  }
});
test("category labels, help and variant-specific default previews stay aligned with model selection", () => {
  assert.deepEqual(Object.keys(zh.categories).sort(), [...CATEGORY_IDS].sort());
  for (const id of categoryIds(empty)) {
    const old = { description: source.categories[id].description };
    const help = categoryInfo(id, old);
    assert.match(help.name, /\p{Script=Han}/u);
    assert.match(help.description, /\p{Script=Han}/u);
    for (const [idModel, field] of [
      ["gpt-6.2-sol", "gpt6"],
      ["gpt-5.5", "gpt55"],
      ["gpt-5-6", "gpt55"],
      ["GLM-5.3-Flash", "prompt"],
    ]) {
      const pair = promptPair(
        "categories",
        id,
        { prompt: "edited" },
        { model: idModel },
      );
      assert.equal(pair.source, source.categories[id][field]);
      translated(pair, id + field);
      assert.equal(
        pair.zh === zh.categories[id].prompt,
        pair.source === source.categories[id].prompt,
      );
    }
  }
  const s = { ...empty, roles: { "sisyphus-junior": { model } } };
  assert.equal(
    defaultsFor(s, "categories", "deep").zh,
    zh.categories.deep.gpt6,
  );
  assert.equal(
    categoryInfo("deep", { description: "自己的说明" }).description,
    "自己的说明",
  );
  assert.equal(
    promptPair(
      "categories",
      "deep",
      { originalPrompt: "Independent original." },
      model,
    ).zh,
    undefined,
  );
});
test("originals and optional translations never overwrite active prompt content or effort", () => {
  for (const kind of ["roles", "categories"]) {
    const draft = {
      name: "角色",
      prompt: "First",
      originalPromptZh: "初始内容",
      model,
    };
    const entry = { kind, id: "custom", creating: true, draft };
    const op = itemChange(empty, entry);
    assert.deepEqual(op.value, {
      name: "角色",
      originalPrompt: "First",
      originalPromptZh: "初始内容",
      model,
    });
    const s = { ...empty, [kind]: { custom: op.value } };
    const edit = {
      ...entry,
      creating: false,
      draft: { ...op.value, prompt: "Edited" },
    };
    assert.equal(itemChange(s, edit).value.prompt, "Edited");
    assert.deepEqual(defaultsFor(s, kind, "custom", edit.draft), {
      source: "First",
      zh: "初始内容",
    });
    assert.deepEqual(
      itemChange(s, { ...edit, draft: { ...edit.draft, prompt: "First" } })
        .value,
      op.value,
    );
    assert.throws(() => itemChange(s, entry));
    assert.throws(() => itemChange(empty, edit));
  }
  const original = defaultsFor(empty, "categories", "deep");
  const change = itemChange(empty, {
    id: "deep",
    kind: "categories",
    creating: false,
    draft: {
      description: categoryInfo("deep").description,
      prompt: original.source,
    },
  });
  assert.deepEqual(change.value, {});
});
test("only custom items can be removed; order updates and linked uses are scoped to the right collection", () => {
  for (const [kind, builtins] of [
    ["roles", ROLE_IDS],
    ["categories", CATEGORY_IDS],
  ]) {
    for (const id of [...builtins, "off", "constructor", "../bad"]) {
      assert.equal(custom(kind, id), false);
      assert.throws(() =>
        removeItem({ ...empty, [kind]: { [id]: { model } } }, kind, id),
      );
    }
    assert.throws(() => removeItem(empty, kind, "unknown"));
  }
  const s = {
    roles: { probe: { category: "probe" } },
    categories: { probe: {} },
    agentOrder: ["sisyphus", "probe", "atlas"],
    skillDefinitions: { test: { agent: "probe" } },
    teamMode: { teams: [{ name: "QA", members: [{ category: "probe" }] }] },
  };
  assert.deepEqual(removeItem(s, "roles", "probe"), [
    { op: "unset", path: ["roles", "probe"] },
    { op: "set", path: ["agentOrder"], value: ["sisyphus", "atlas"] },
  ]);
  assert.deepEqual(removeItem(s, "categories", "probe"), [
    { op: "unset", path: ["categories", "probe"] },
  ]);
  assert.deepEqual(references(s, "roles", "probe"), ["技能 test"]);
  assert.deepEqual(references(s, "categories", "probe"), [
    "智能体 probe",
    "团队 QA",
  ]);
});
