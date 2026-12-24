import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../dist/upstream.js";
import { ROLE_IDS } from "../src/config.ts";
import { Config } from "../src/host/schema.ts";
import { promptContent } from "../src/host/prompt-content.ts";
import {
  editableRole,
  itemChange,
  variableChange,
} from "../src/client/settings.ts";
import {
  hasDefaultEnvironment,
  modelCore,
  previewModel,
} from "../src/prompt-template.ts";

const glm = {
  provider: "local",
  model: "GLM-5.3-Flash",
  reasoningEffort: "low",
};
const gpt = {
  provider: "server",
  model: "gpt-6.2-sol-reverse",
  reasoningEffort: "high",
};
const cwd = String.raw`D:\项目\$&\test`;
function content(options = {}) {
  return promptContent(
    {
      settings: { roles: {}, categories: {} },
      role: "oracle",
      current: glm,
      cwd,
      available: [],
      categories: [],
      skills: [],
      tools: ["read"],
      board: false,
      ...options,
    },
    api,
  );
}

test("the unedited defaults and full dynamic template use the live upstream role and environment exactly once", () => {
  for (const role of ROLE_IDS) {
    for (const current of [glm, gpt]) {
      const base = api.rolePrompt(
        role,
        current.provider + "/" + current.model,
        [],
        ["read"],
      );
      const expected =
        base +
        (hasDefaultEnvironment(role) ? "\n\n" + api.createEnvContext() : "");
      assert.equal(content({ role, current }).base, expected, role);
      const settings = {
        roles: { [role]: { prompt: "{{omo.default}}\nNote" } },
        categories: {},
      };
      assert.equal(
        content({ role, current, settings }).base,
        expected + "\nNote",
        role,
      );
    }
    const preview = api.rolePrompt(role, previewModel(role));
    const editable = editableRole(role);
    assert.equal(
      editable.includes("{{system.workstation}}"),
      !!modelCore(preview),
      role,
    );
    assert.doesNotMatch(editable, /deepseek-v4-pro|"id":"gpt-5\.5"/i, role);
  }
});

test("editing, saving and changing the real selection keeps the template dynamic", () => {
  const prompt =
    editableRole("oracle") +
    "\nNote {{role.name}} {{model.full}} {{model.preset}} {{model.reasoningEffort}} {{var.style}}";
  const settings = {
    roles: { oracle: { model: glm, prompt } },
    categories: {},
    promptVariables: { style: "brief" },
  };
  const first = content({ settings }).base;
  assert.match(first, /Note Oracle local\/GLM-5\.3-Flash glm-5\.3 low brief$/);
  assert.doesNotMatch(first, /deepseek-v4-pro/);
  settings.promptVariables.style = "full";
  const next = content({ settings, current: gpt }).base;
  assert.match(
    next,
    /Note Oracle server\/gpt-6\.2-sol-reverse gpt-6\.2 high full$/,
  );
  assert.equal(
    modelCore(next),
    modelCore(
      api.rolePrompt("oracle", "server/gpt-6.2-sol-reverse", [], ["read"]),
    ),
  );
  assert.equal(settings.roles.oracle.prompt, prompt);
  assert.equal(
    editableRole("oracle", settings.roles.oracle, true),
    editableRole("oracle"),
  );
});

test("legacy preview frames upgrade only on an exact match and never mutate stored prose", () => {
  const legacy =
    api.rolePrompt("oracle", previewModel("oracle")) +
    "\nMy custom example deepseek-v4-pro";
  const item = { prompt: legacy };
  assert.equal(
    editableRole("oracle", item),
    editableRole("oracle") + "\nMy custom example deepseek-v4-pro",
  );
  const settings = { roles: { oracle: item }, categories: {} };
  const rendered = content({ settings }).base;
  assert.match(modelCore(rendered), /GLM-5\.3-Flash/);
  assert.ok(rendered.endsWith("My custom example deepseek-v4-pro"));
  assert.equal(item.prompt, legacy);
  item.prompt = legacy.replace("You are", "Edited: You are");
  assert.equal(content({ settings }).base, item.prompt);
  assert.equal(editableRole("oracle", item), item.prompt);
});

test("expanded core preserves custom instructions, workstation and live identity across models", () => {
  const original = editableRole("oracle");
  const prompt = original.replace(
    "## Intent Gate",
    "## My instructions {{var.note}}",
  );
  const settings = {
    roles: { oracle: { prompt } },
    categories: {},
    promptVariables: { note: "today" },
  };
  for (const current of [glm, gpt, { provider: "example", model: 'a"b' }]) {
    const live = modelCore(content({ current }).base);
    const edited = modelCore(content({ current, settings }).base);
    assert.match(edited, /## My instructions today/);
    assert.doesNotMatch(edited, /\{\{(model|system|omo)\./);
    for (const pattern of [
      /^Model: .+$/m,
      /<workstation>[\s\S]*?<\/workstation>/,
      /ref="[^"]+"/,
    ]) {
      assert.ok(live.match(pattern));
      assert.equal(edited.match(pattern)[0], live.match(pattern)[0]);
    }
  }
  assert.equal(
    editableRole("oracle", { prompt: "{{omo.modelCore}}\nCustom" }),
    modelCore(original) + "\nCustom",
  );
  assert.equal(
    editableRole("oracle", { prompt: "\\{{omo.modelCore}}" }),
    "\\{{omo.modelCore}}",
  );
  assert.equal(editableRole("oracle", { prompt }), prompt);
  assert.doesNotMatch(
    content({ settings: { ...settings, disableOmoEnv: true } }).base,
    /- CPU: /,
  );
});

test("only named fields are interpolated, without recursive substitutions or ambient credentials", () => {
  const variables = variableChange([
    ["project", "$& {{model.id}}"],
    ["empty", ""],
  ]).value;
  assert.deepEqual(
    Config({ promptVariables: variables }).promptVariables.get(),
    variables,
  );
  const settings = {
    promptVariables: variables,
    roles: {
      qa: {
        name: "核验员",
        originalPrompt: String.raw`{{role.id}} {{role.name}} {{model.provider}} {{ model.id }} {{workspace.cwd}} {{var.project}}|{{var.empty}}|\{{model.id}} {{env.API_KEY}} {{var.missing}} {{var.constructor}} {{var.toString}}`,
        promptAppend:
          "{{system.platform}}/{{system.arch}} {{system.locale}} {{system.timezone}}",
      },
    },
    categories: {},
  };
  const out = content({ role: "qa", settings });
  assert.equal(
    out.base,
    "qa 核验员 local GLM-5.3-Flash " +
      cwd +
      " $& {{model.id}}||{{model.id}} {{env.API_KEY}} {{var.missing}} {{var.constructor}} {{var.toString}}",
  );
  const locale = Intl.DateTimeFormat().resolvedOptions();
  assert.equal(
    out.roleAppend,
    process.platform +
      "/" +
      process.arch +
      " " +
      locale.locale +
      " " +
      locale.timeZone,
  );
  settings.disableOmoEnv = true;
  settings.roles.qa.originalPrompt = "{{workspace.cwd}}{{omo.environment}}";
  assert.equal(content({ role: "qa", settings }).base, "");
  assert.equal(content({ role: "qa", settings }).roleAppend, "/  ");
  for (const name of [
    "__proto__",
    "constructor",
    "bad.name",
    "bad name",
    "2",
  ]) {
    assert.throws(() => variableChange([[name, "text"]]));
  }
  assert.throws(() =>
    variableChange([
      ["test", "x"],
      [" test ", "y"],
    ]),
  );
});

test("a category expands its own default and variables before the shared token limit, including retries", () => {
  const role = "sisyphus-junior",
    category = "deep";
  const settings = {
    roles: { [role]: { promptAppend: "R {{role.id}}" } },
    categories: {
      deep: {
        prompt: "{{omo.default}}\nC {{category.id}} {{model.id}}",
        promptAppend: "A {{category.name}}",
      },
    },
  };
  const opts = {
    role,
    category,
    settings,
    promptBudget: { limit: 5000, skills: "Literal skill {{model.id}}" },
  };
  for (const current of [glm, gpt]) {
    const out = content({ ...opts, current });
    const expected = api.categoryPrompt(
      "deep",
      current.provider + "/" + current.model,
    );
    assert.ok(
      out.base.endsWith(
        "Literal skill {{model.id}}\n\n" +
          expected +
          "\nC deep " +
          current.model +
          "\n\nA Deep",
      ),
    );
    assert.equal(out.base.split(expected).length, 2);
    assert.equal(out.roleAppend, "R sisyphus-junior");
    assert.equal(out.categoryText, "");
    assert.equal(out.categoryAppend, "");
  }
  settings.categories.deep.prompt = "{{model.full}} ".repeat(20);
  settings.categories.deep.maxPromptTokens = 12;
  const out = content(opts);
  const bounded = api.buildSystemContentWithTokenLimit(
    {
      skillContent: opts.promptBudget.skills,
      categoryPromptAppend: "local/GLM-5.3-Flash ".repeat(20) + "\n\nA Deep",
    },
    12,
  );
  assert.ok(out.base.endsWith(bounded));
});

test("custom role and category originals and edits store literal variables", () => {
  for (const kind of ["roles", "categories"]) {
    const settings = { roles: {}, categories: {} };
    const editor = {
      kind,
      id: "probe",
      creating: true,
      draft: { prompt: "{{model.id}}" },
    };
    const created = itemChange(settings, editor).value;
    assert.equal(created.originalPrompt, "{{model.id}}");
    settings[kind].probe = created;
    const edited = itemChange(settings, {
      ...editor,
      creating: false,
      draft: { ...created, prompt: "{{model.full}}" },
    }).value;
    assert.equal(edited.prompt, "{{model.full}}");
    const opts = kind === "roles" ? { role: "probe" } : { category: "probe" };
    const field = kind === "roles" ? "base" : "categoryText";
    assert.equal(content({ settings, ...opts })[field], glm.model);
    settings[kind].probe = edited;
    assert.equal(
      content({ settings, ...opts, current: gpt })[field],
      "server/" + gpt.model,
    );
  }
});
