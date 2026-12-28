// Verify the public release directly from a checkout, without private QA archives.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const root = fileURLToPath(new URL("../", import.meta.url));
const bytes = (name) => readFileSync(resolve(root, name));
const read = (name) => bytes(name).toString("utf8");
const json = (name) => JSON.parse(read(name));
const manifest = json("package.json");
const lock = json("package-lock.json");
const { name, version, engines } = manifest;
assert.equal(manifest.license, "SUL-1.0");
assert.equal(lock.packages[""].license, manifest.license);
assert.match(manifest.description, /Sustainable Use License 1\.0/);
const upstream = read("LICENSE.upstream.md");
const start = upstream.indexOf("## Sustainable Use License");
assert.ok(start >= 0);
assert.equal(read("LICENSE"), upstream.slice(start).replace(/^#+ /gm, ""));
for (const file of ["README.md", "NOTICE.md"]) {
  assert.ok(read(file).includes("[Sustainable Use License 1.0](LICENSE)"), file);
}
assert.equal(lock.version, version);
assert.equal(lock.packages[""].version, version);
assert.deepEqual(lock.packages[""].engines, engines);
assert.equal(engines.dsh, ">=0.3.0-rc.4");
assert.deepEqual(lock.packages[""].peerDependencies, manifest.peerDependencies);
for (const [dependency, range] of Object.entries(manifest.peerDependencies)) {
  if (dependency.startsWith("@deepseek-ai/dsh-")) {
    assert.equal(range, engines.dsh, dependency);
  }
}
assert.equal(json("tests/skill-probe/package.json").engines.dsh, engines.dsh);
assert.equal(manifest.dsh.bundle.patch, "./cordis.patch.yml");
assert.ok(
  load(read(manifest.dsh.bundle.patch)).some((op) =>
    op.insert?.some((entry) => entry.name === name && entry.id === name),
  ),
);
for (const locale of ["en", "zh"]) {
  const { meta } = json("locale/" + locale + ".json");
  assert.equal(meta.title, "OMO");
  assert.match(meta.description, /oh-my-openagent/);
  assert.match(meta.description, /Sustainable Use License 1\.0/);
}

const vendor = "src/upstream/vendor/";
const files = readdirSync(resolve(root, vendor + "packages"), {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile())
  .map((entry) =>
    resolve(entry.parentPath, entry.name)
      .slice(resolve(root, vendor).length + 1)
      .replaceAll("\\", "/"),
  );
const skills = files.filter((file) =>
  /^packages\/shared-skills\/skills\/[^/]+\/SKILL\.md$/.test(file),
);
assert.equal(skills.length, 8);
assert.deepEqual(
  files.sort(),
  [...json(vendor + "UPSTREAM_FILES.json"), ...skills].sort(),
);
for (const file of skills) {
  assert.deepEqual(
    bytes("dist/skills/" + file.split("/").at(-2) + "/SKILL.md"),
    bytes(vendor + file),
  );
}

const tarball = resolve(root, process.argv[2] ?? name + "-" + version + ".tgz");
const tar = (...args) =>
  execFileSync("tar", args, {
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
const packed = tar("-tf", tarball).toString().trim().split(/\r?\n/);
const expected = [
  "package.json",
  "cordis.patch.yml",
  "icon.svg",
  "README.md",
  "LICENSE",
  "LICENSE.upstream.md",
  "NOTICE.md",
  "locale/en.json",
  "locale/zh.json",
  "dist/host.js",
  "dist/client.js",
  "dist/upstream.js",
  "dist/omo-lsp.mjs",
  ...skills.map((file) => file.replace("packages/shared-skills/", "dist/")),
];
assert.deepEqual(
  packed.sort(),
  expected.map((path) => "package/" + path).sort(),
);
const sha = (data) => createHash("sha256").update(data).digest("hex");
for (const path of expected) {
  assert.equal(
    sha(tar("-xOf", tarball, "package/" + path)),
    sha(bytes(path)),
    path,
  );
}

const screenshots = json("screenshots.json");
assert.ok(Array.isArray(screenshots) && screenshots.length);
for (const file of ["assets/icon-180.png", ...screenshots]) {
  assert.match(file, /^assets\/[a-z0-9-]+\.png$/);
  assert.equal(bytes(file).subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
}
const repo = "https://github.com/zhouzhaoming/dsh-omo";
const readme = read("README.md");
const release = readme.match(/\/releases\/tag\/v(\d+\.\d+\.\d+)\)/)?.[1];
assert.ok(release, "README must link to the published release");
assert.equal(release, version, "README download must match the package version");
assert.doesNotMatch(readme, /^(?:#{1,6} |\*\*)(?:本地构建|更新日志|版本更新记录|v?\d+\.\d+\.\d+)/m, "Keep release notes on GitHub Releases");
assert.ok(
  readme.includes(
    `${repo}/releases/download/v${release}/${name}-${release}.tgz`,
  ),
);
for (const doc of [
  "README.md",
  "NOTICE.md",
  "docs/architecture.md",
  "docs/configuration.md",
  "docs/development.md",
]) {
  for (const [, target] of read(doc).matchAll(/\]\(([^)]+)\)/g)) {
    const link = target.split("#")[0];
    if (!link) continue;
    const prefix = [
      repo + "/blob/main/",
      "https://raw.githubusercontent.com/zhouzhaoming/dsh-omo/main/",
    ].find((s) => link.startsWith(s));
    if (!prefix && /^https?:/.test(link)) continue;
    const path = prefix
      ? link.slice(prefix.length)
      : resolve(dirname(doc), link);
    assert.ok(existsSync(resolve(root, path)), doc + " → " + link);
  }
}

// The historical migration ledger is separate from current release coverage.
const rows = [
  ...read("FEATURE_CHECKLIST.md").matchAll(
    /^- \[([ x])\] \*\*(\w+-\d+)\*\* /gm,
  ),
];
assert.equal(rows.length, 492);
assert.equal(new Set(rows.map((row) => row[2])).size, rows.length);
const open = rows
  .filter((row) => row[1] === " ")
  .map((row) => row[2])
  .sort();
const gaps = [...read("review/REMAINING.md").matchAll(/^\| (\w+-\d+) \|/gm)]
  .map((row) => row[1])
  .sort();
assert.deepEqual(open, gaps);
assert.ok(
  read("FEATURE_CHECKLIST.md").includes(
    "通过 " +
      (rows.length - open.length) +
      " 条。待验证 " +
      open.length +
      " 条。",
  ),
);
for (const id of ["DSH-017", "TOOL-014"])
  assert.ok(open.includes(id), "Re-audit " + id);
console.log(
  name,
  version,
  packed.length,
  "verified package entries, docs and ledger OK",
);
console.log("SHA256", sha(bytes(tarball)));
