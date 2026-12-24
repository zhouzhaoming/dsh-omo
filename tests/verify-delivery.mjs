// Offline check of the delivery tree, the actual npm tarball and all item ids.
import { readFileSync, existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (name) => readFileSync(resolve(root, name), "utf8");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const manifest = JSON.parse(read("package.json"));
const delivery = "review/release/dsh-omo-" + manifest.version;
const tgz = resolve(root, delivery + ".tgz");
const record = JSON.parse(read(delivery + "-validation.json"));
assert.equal(record.package, basename(tgz));
assert.equal(record.sha256, sha(readFileSync(tgz)));
const historicalSuites = [
  "native-smoke",
  "policies",
  "lsp",
  "monitor",
  "routing",
  "plans",
  "catalog",
  "teams",
  "skills",
  "inputs",
  "pairs",
  "workflow",
  "recovery",
  "gateway",
  "lineage",
  "supervision",
  "pruning",
  "registry",
  "atlas",
  "reviews",
  "adapters",
  "board",
  "hashline",
  "rules",
  "metadata",
  "work",
  "slash",
  "lifetime",
  "summaries",
  "visual",
  "ulw",
  "comments",
  "modes",
  "ui-modes",
  "switch",
  "orphan",
];
// The last full-port baseline remains independently verifiable.
const history = JSON.parse(
  read("review/release/dsh-omo-0.6.2-validation.json"),
);
assert.deepEqual(
  history.native.toSorted(),
  historicalSuites.map((k) => k + "-0.6.2.json").sort(),
);
for (const name of history.native)
  assert.equal(
    sha(readFileSync(resolve(root, "review/release", name))),
    history.evidence[name],
  );
const priorSuites = [
  "presets",
  "livepresets",
  "isolation",
  "switch",
  "modes",
  "ulw",
  "skillmcp",
  "skills",
  "teams",
  "workflow",
];
const previous = JSON.parse(
  read("review/release/dsh-omo-0.7.0-validation.json"),
);
assert.equal(
  sha(readFileSync(resolve(root, "review/release", previous.package))),
  previous.sha256,
);
assert.deepEqual(
  previous.native.toSorted(),
  priorSuites.map((id) => id + "-0.7.0.json").sort(),
);
for (const id of previous.native)
  assert.equal(
    sha(readFileSync(resolve(root, "review/release", id))),
    previous.evidence[id],
  );
const prevNative = [
  "wave",
  "ulw",
  "modes",
  "workflow",
  "skills",
  "teams",
  "isolation",
  "switch",
];
const prevOrchestration = JSON.parse(
  read("review/release/dsh-omo-0.7.2-validation.json"),
);
assert.deepEqual(
  prevOrchestration.native.toSorted(),
  prevNative.map((n) => n + "-0.7.2.json").sort(),
);
assert.equal(
  sha(readFileSync(resolve(root, "review/release", prevOrchestration.package))),
  prevOrchestration.sha256,
);
for (const [file, hash] of Object.entries(prevOrchestration.evidence)) {
  assert.equal(sha(readFileSync(resolve(root, "review/release", file))), hash);
}
const suites = [
  "primary",
  "editor",
  "ui-modes",
  "switch",
  "isolation",
  "skills",
  "wave",
  "ulw",
  "modes",
  "workflow",
];
const receipt = (name) =>
  JSON.parse(read("review/release/" + name + "-" + manifest.version + ".json"));
const primary = receipt("primary");
assert.deepEqual(
  primary.map((x) => x.role),
  ["sisyphus", "prometheus", "atlas", "hephaestus", "off"],
);
for (const state of primary.slice(0, 4)) {
  assert.equal(state.model, "deepseek-v4-pro");
  assert.equal(state.effort, "high");
}
assert.equal(primary.at(-1).model, "GLM-5.3-Flash");
assert.equal(new Set(primary.map((x) => x.system)).size, 5);
assert.deepEqual(receipt("editor").primaryNames, {
  sisyphus: "西西弗斯",
  hephaestus: "赫淮斯托斯",
  prometheus: "普罗米修斯",
  atlas: "阿特拉斯",
});
for (const desc of [
  manifest.description,
  ...["zh", "en"].map(
    (lang) => JSON.parse(read("locale/" + lang + ".json")).meta.description,
  ),
]) {
  assert.match(desc, /oh-my-openagent/);
}
const skills = receipt("skills");
assert.equal(Object.keys(skills).length, 20);
const bg = skills.BACKGROUND;
assert.deepEqual(bg.delegationTools, ["subagent"]);
assert.equal(bg.results[0].meta.agent, "explore");
assert.equal(bg.results[0].meta.backgroundTaskId, bg.children[0].session);
assert.deepEqual(
  bg.notifications.map((n) => n.session),
  [bg.children[0].session],
);
assert.deepEqual(bg.children[0].skills, ["qa-check", "qa-other"]);
assert.ok(bg.children[0].nativeContent && bg.children[0].omoContent);
assert.deepEqual(skills.CATEGORY.children[0].skills, ["hyperplan"]);
for (const key of ["NOROUTE", "NOSKILL"]) {
  assert.ok(skills[key].results[0].failed);
  assert.equal(skills[key].children, undefined);
}
const comparison = receipt("prompts");
const count = comparison.catalogRows + comparison.custom.length;
assert.equal(comparison.sameErrors, 0);
assert.equal(comparison.exactRolePrompts, count * 11);
assert.equal(comparison.exactCategoryPrompts, count * 8);
assert.ok(comparison.previewsMatch);
assert.equal(comparison.after, record.files["dist/upstream.js"]);
assert.equal(
  comparison.before,
  JSON.parse(read("review/release/dsh-omo-0.7.3-validation.json")).files[
    "dist/upstream.js"
  ],
);
assert.doesNotMatch(
  read("dist/upstream.js"),
  /pi-ai\/dist\/providers\/data\/|node_modules\/jsonc-parser\//,
);
assert.equal(
  Object.keys(JSON.parse(read("review/release/presets-0.7.0.json"))).length,
  13,
);
assert.deepEqual(
  Object.keys(JSON.parse(read("review/release/livepresets-0.7.0.json"))).sort(),
  ["DOCS", "EXA", "GREP"],
);
assert.equal(receipt("isolation").off[0].lsp, false);
assert.equal(receipt("isolation").firstStillOn[0].lsp, true);
assert.equal(receipt("ulw").children.length, 26);
const editor = receipt("editor");
assert.equal(editor.roles, 11);
assert.equal(editor.categories, 8);
assert.deepEqual(editor.deleted.toSorted(), ["review-helper", "review-topic"]);
for (const field of ["defaultRestored", "draftPreserved", "keyboard", "narrow"])
  assert.equal(editor[field], true);
assert.equal(editor.effort, "low");
assert.equal(receipt("ui-modes").rows, 12);
const live = JSON.parse(read("review/release/dispatch-0.7.2.json"));
assert.equal(live.archive, prevOrchestration.sha256);
for (const [id, n] of [
  ["desktop", 4],
  ["online", 4],
  ["local", 2],
  ["general", 2],
]) {
  const { children, root, peak, startSpreadMs, durationMs, answer } =
    live.cases[id];
  assert.ok(answer.length > 0);
  assert.equal(
    root.model,
    id === "desktop" ? "deepseek-v4-pro" : "gpt-6.2-sol-reverse",
  );
  if (id === "desktop") assert.equal(root.effort, "high");
  assert.deepEqual(root.batches, [n]);
  assert.equal(root.resumes.length, id === "desktop" ? 1 : 0);
  if (id === "desktop") assert.equal(root.resumes[0].role, "librarian");
  assert.equal(children.length, n);
  assert.equal(peak, n);
  assert.ok(
    Math.max(...children.map((c) => c.start)) <
      Math.min(...children.map((c) => c.end)),
  );
  assert.equal(startSpreadMs, children.at(-1).start - children[0].start);
  assert.equal(durationMs, root.end - root.start);
  assert.equal(new Set(children.map((c) => c.label)).size, n);
  for (const c of [root, ...children]) {
    const resumed = id === "desktop" && c.label?.includes("rollup");
    assert.deepEqual(
      c.reason,
      resumed ? ["completed", "completed"] : ["completed"],
    );
    assert.equal(c.errors, 0);
    assert.match(c.sha256, /^[a-f0-9]{64}$/);
  }
  for (const c of children) {
    assert.equal(c.model, "GLM-5.3-Flash");
    assert.equal(c.effort, id === "desktop" ? "medium" : "low");
    if (id === "online" || id === "desktop") {
      assert.equal(c.role, "librarian");
      assert.deepEqual(c.tools, ["web_fetch"]);
    }
    if (id === "local") {
      assert.equal(c.role, "explore");
      assert.ok(c.tools.includes("read"));
    }
  }
}
assert.deepEqual(live.cases.general.children.map((c) => c.category).sort(), [
  "unspecified-low",
  "writing",
]);
const wave = receipt("wave");
assert.equal(Object.keys(wave).length, 10);
assert.equal(wave.SLOTS.peak, 2);
assert.equal(wave.SLOTS.details.length, 5);
assert.equal(wave.OFF.details.length, 0);
assert.deepEqual(wave.RETRY.details.map((c) => c.turns).sort(), [1, 2]);
for (const name of ["NEWS", "ARCH"]) {
  assert.ok(wave[name].peak >= 3);
  assert.equal(wave[name].details.length, 4);
}
assert.ok(wave.NEWS.details.every((c) => c.role === "librarian"));
assert.deepEqual(wave.ARCH.details.map((c) => c.role).sort(), [
  "explore",
  "explore",
  "metis",
  "oracle",
]);
assert.deepEqual(
  record.native.toSorted(),
  suites.map((id) => id + "-" + manifest.version + ".json").sort(),
);
for (const name of record.native) {
  assert.ok(Object.hasOwn(record.evidence, name), name);
  const values = JSON.parse(read("review/release/" + name));
  assert.ok(Object.keys(values).length > 0, name);
}
assert.equal(
  record.benchmarkVersion,
  JSON.parse(read("review/benchmark-0.6.1/results.json")).plugin,
);
const switching = JSON.parse(
  read("review/release/switch-" + manifest.version + ".json"),
);
assert.equal(
  switching.patchSha256,
  sha(readFileSync(resolve(root, "review/release/omo-models.patch.yml"))),
);
const tar = (...args) =>
  execFileSync("tar", args, { windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
const files = tar("-tf", tgz).toString().trim().split(/\r?\n/);
assert.equal(files.length, new Set(files).size);
for (const item of files) {
  assert.match(
    item,
    /^package\/(?:dist\/|locale\/|(?:package\.json|cordis\.patch\.yml|icon\.svg|README\.md|LICENSE\.upstream\.md|NOTICE\.md)$)/,
  );
  assert.ok(!item.split("/").includes(".."));
  const path = item.slice("package/".length);
  const packed = sha(tar("-xOf", tgz, item));
  assert.equal(packed, sha(readFileSync(resolve(root, path))), path);
  assert.equal(packed, record.files[path], path);
}
for (const name of [
  "package.json",
  "dist/host.js",
  "dist/omo-lsp.mjs",
  "dist/upstream.js",
  "dist/client.js",
  "cordis.patch.yml",
])
  assert.ok(files.includes("package/" + name));
for (const [file, hash] of Object.entries(record.evidence))
  assert.equal(
    sha(readFileSync(resolve(root, "review/release", file))),
    hash,
    file,
  );
const checklist = read("FEATURE_CHECKLIST.md");
const rows = [
  ...checklist.matchAll(
    /^- \[([ x])\] \*\*(\w+-\d+)\*\* [^\n]+\r?\n(?:  - .*\r?\n){3}  - 实现位置及证据 (.+)$/gm,
  ),
];
assert.equal(rows.length, 492);
assert.equal(new Set(rows.map((row) => row[2])).size, 492);
const n = rows.filter((row) => row[1] === "x").length;
const report = read("review/EFFICIENCY.html");
for (const version of ["0.3.0", "0.1.0"]) {
  assert.ok(report.includes(">" + version + "</label>"));
}
for (const metric of ["tokens", "net", "seconds", "calls"]) {
  assert.equal(report.split('class="plot ' + metric + '"').length - 1, 2);
}
for (const link of report.matchAll(/href="([^"]+)"/g)) {
  assert.ok(existsSync(resolve(root, "review", link[1])), link[1]);
}
const gaps = [
  ...read("review/REMAINING.md").matchAll(/^\| (\w+-\d+) \|/gm),
].map((row) => row[1]);
assert.deepEqual(
  gaps.sort(),
  rows
    .filter((row) => row[1] === " ")
    .map((row) => row[2])
    .sort(),
);
assert.ok(
  checklist.includes(
    "通过 " + n + " 条。待验证 " + (rows.length - n) + " 条。",
  ),
);
for (const id of ["DSH-017", "TOOL-014"])
  assert.ok(
    rows.some((row) => row[2] === id && row[1] === " "),
    "Re-audit known limitation " + id + " before changing this check",
  );
for (const doc of [
  "FEATURE_CHECKLIST.md",
  "README.md",
  "IMPLEMENTATION_PLAN.md",
  "review/NATIVE_VERIFICATION.md",
  "review/OMO_MCP_SKILLS.md",
  "review/ULW_0.7.2.md",
  "review/SETTINGS_0.7.3.md",
  "review/CLEANUP_0.7.4.md",
  "review/PRIMARY_0.7.5.md",
  "review/EFFICIENCY.md",
  "review/ULW_COMPARISON.md",
  "review/REMAINING.md",
  "review/benchmark-0.3.0/COMPARISON.md",
  "review/benchmark/COMPARISON.md",
]) {
  for (const [, link] of read(doc).matchAll(/\]\(([^)]+)\)/g)) {
    if (link.startsWith("http") || link.startsWith("#")) continue;
    assert.ok(
      existsSync(resolve(root, dirname(doc), link)),
      doc + " → " + link,
    );
  }
}
console.log(
  manifest.version,
  files.length + " matching package entries",
  suites.length +
    " native suites, evidence and links OK. Historical full-port checklist " +
    n +
    "/" +
    rows.length,
);
