import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../dist/upstream.js";
import { CATEGORY_IDS, ROLE_IDS } from "../src/config.ts";
import { coreTemplate, modelCore } from "../src/prompt-template.ts";
import { promptContent } from "../src/host/prompt-content.ts";
import { editableRole, promptPair } from "../src/client/settings.ts";

const models = [
  "rt-openai/gpt-6.2-sol-reverse",
  "openai/gpt-5.2",
  "ylzrt/GLM-5.3-Flash",
  "ylzrt/deepseek-v4-flash",
  "ylzrt/deepseek-v4-pro",
  "anthropic/claude-opus-5-5-reverse",
  "google/gemini-3-pro-preview",
  "moonshot/kimi-k2-code",
  "other/unknown",
];
const unframed = new Set(["explore", "librarian", "multimodal-looker"]);
const getPrompt = (id, model) =>
  api.rolePrompt(id, model, [], ["read", "subagent"], [], [
    { name: "unspecified-high", description: "Large scope" },
    { name: "unspecified-low", description: "Small scope" },
  ]);

test("every role keeps one body across model changes, including GPT Hephaestus and Kimi Metis", () => {
  const shared = coreTemplate(modelCore(getPrompt("oracle", models[0])));
  for (const id of ROLE_IDS) {
    const expected = coreTemplate(getPrompt(id, models[0]));
    assert.ok(expected.length > 100, id);
    for (const model of models) {
      const text = getPrompt(id, model);
      assert.equal(coreTemplate(text), expected, id + " " + model);
      if (unframed.has(id)) {
        assert.equal(modelCore(text), "");
        continue;
      }
      assert.equal(coreTemplate(modelCore(text)), shared);
      assert.equal(text.match(/<omo-model-core /g)?.length, 1);
      const identity = JSON.parse(/^Model: (.+)$/m.exec(text)[1]);
      assert.equal(identity.provider + "/" + identity.id, model);
      assert.equal(identity.preset, "universal");
      assert.equal(text.match(/A permission denial or a refusal by the user/g)?.length, 1);
    }
  }
});

test("eight categories use their original common text on all models and in previews", () => {
  for (const id of CATEGORY_IDS) {
    const preview = promptPair("categories", id);
    for (const model of models) {
      assert.equal(api.categoryPrompt(id, model), preview.source, id);
      assert.deepEqual(promptPair("categories", id, {
        model: { provider: "qa", model },
      }), preview);
    }
  }
});

test("ULW and combined Hyperplan keep their envelopes on switch and resume", () => {
  for (const raw of ["ulw", "ultrawork", "hpp ulw", "ulw hyperplan"]) {
    const detect = (model) => api.detectKeywordsWithType(raw, "sisyphus", model);
    const expected = detect(models[0]);
    for (const model of models) assert.deepEqual(detect(model), expected);
    const message = expected.find((e) => e.type.includes("ultrawork")).message;
    assert.match(message, /Strongly prefer DSH.s native subagents/);
    assert.doesNotMatch(message, /at least two|minimum of two/i);
    assert.equal(api.resumedExpansion(message, true), message);
    const old = message.replace(/<ultrawork-mode>[\s\S]*?<\/ultrawork-mode>/, "<ultrawork-mode>old preset</ultrawork-mode>");
    assert.equal(api.resumedExpansion(old, true), message);
    assert.equal(api.resumedExpansion(old, false), old);
  }
  assert.equal(api.resumedExpansion(undefined, true), api.detectKeywordsWithType("ulw", "sisyphus")[0].message);
});

test("custom instructions, model variables, and role changes survive fallback without injecting workstation details when disabled", () => {
  const original = editableRole("oracle");
  const settings = {
    roles: { oracle: { prompt: original + "\nOnly my scope {{model.full}}" } },
    categories: {},
    disableOmoEnv: true,
  };
  for (const model of models) {
    const [provider, id] = model.split("/");
    const base = promptContent({
      role: "oracle", settings, current: { provider, model: id },
      available: [], tools: [], skills: [], categories: [], board: false,
    }, api).base;
    assert.ok(base.endsWith("Only my scope " + model));
    assert.doesNotMatch(base, /<workstation>|\{\{model\./);
    assert.equal(settings.roles.oracle.prompt, original + "\nOnly my scope {{model.full}}");
  }
});
