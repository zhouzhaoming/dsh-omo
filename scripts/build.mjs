import { build } from "esbuild";
import { buildUpstream } from "./build-upstream.mjs";
import { coreTemplate, previewModel } from "../src/prompt-template.ts";
import { writeFileSync, mkdirSync, cpSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const staged = process.argv.includes("--stage");
const output = staged ? ".qa-bundle/dist" : "dist";
if (staged) {
  mkdirSync(".qa-bundle", { recursive: true });
  for (const name of [
    "package.json",
    "locale",
    "LICENSE",
    "LICENSE.upstream.md",
    "NOTICE.md",
    "cordis.patch.yml",
    "icon.svg",
    "README.md",
  ])
    cpSync(name, ".qa-bundle/" + name, { recursive: true });
}
await buildUpstream(output);
const upstream = await import(
  pathToFileURL(resolve(output, "upstream.js")).href
);
const defaults = {};
const roleIds = [
  "sisyphus",
  "hephaestus",
  "prometheus",
  "atlas",
  "oracle",
  "explore",
  "librarian",
  "multimodal-looker",
  "metis",
  "momus",
  "sisyphus-junior",
];
for (const id of roleIds)
  defaults[id] = coreTemplate(upstream.rolePrompt(id, previewModel(id)));
const categories = Object.fromEntries(
  Object.keys(upstream.categoryDescriptions).map((id) => [
    id,
    {
      description: upstream.categoryDescriptions[id],
      prompt: upstream.categoryPrompt(id, undefined),
      gpt6: upstream.categoryPrompt(id, "openai/gpt-6-astra"),
      gpt55: upstream.categoryPrompt(id, "openai/gpt-5.5"),
    },
  ]),
);
writeFileSync(
  "src/upstream/defaults.json",
  JSON.stringify({ roles: defaults, categories }, null, 2) + "\n",
);
const externalUpstream = {
  name: "local-upstream",
  setup(b) {
    b.onResolve({ filter: /^@dsh-omo\/upstream$/ }, () => ({
      path: "./upstream.js",
      external: true,
    }));
  },
};
await build({
  entryPoints: ["src/host/index.ts"],
  outfile: output + "/host.js",
  platform: "node",
  format: "esm",
  bundle: true,
  target: "node22",
  external: ["@deepseek-ai/*", "zod"],
  plugins: [externalUpstream],
});
await build({
  entryPoints: ["src/client/index.tsx"],
  outfile: output + "/client.js",
  platform: "browser",
  format: "iife",
  bundle: true,
  jsx: "transform",
  jsxFactory: "React.createElement",
  jsxFragment: "React.Fragment",
  external: ["react"],
  banner: {
    js: "window.__ModuleLoader__.load({id:'dsh-omo',factory(require){",
  },
  footer: { js: "return dshOmoClient;}});" },
  globalName: "dshOmoClient",
});
