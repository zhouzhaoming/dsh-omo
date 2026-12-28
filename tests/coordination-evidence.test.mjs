import test from "node:test";
import assert from "node:assert/strict";
import { Collaboration } from "../src/host/collaboration.ts";
import { countNote, directoryPage, pathCounts } from "../src/host/inspection.ts";
import { canRead } from "../src/host/policy.ts";
import { paths } from "../src/host/permissions.ts";
import { publicResult } from "../src/host/child-result.ts";
import { Verification } from "../src/host/verification.ts";
import { nativeToolGuide, replacementGuide, replacementUncertain } from "../src/host/native-tools.ts";

const meta = { shape: "paths", paths: ["a/1.sql", "a/2.sql", "b/3.sql"], total: 3, truncated: false };
const scope = { pattern: "**/*.sql" };
const query = (c, id, options = {}) => c.observe(
  id, id === "main", options.cwd ?? "/one", "glob", options.args ?? scope,
  options.body ?? "private text", options.meta ?? meta, () => options.allowed !== false,
);

test("count the host's returned files and distinct parents, not rendered lines", () => {
  assert.deepEqual(pathCounts(meta), { matches: 3, visible: 3, parents: 2, complete: true });
  assert.equal(pathCounts({ ...meta, paths: ["a\\1", "a\\2", "b\\3"] }).parents, 2);
  assert.match(countNote(pathCounts({ ...meta, total: 500, truncated: true })), /Partial/);
  assert.match(countNote(pathCounts({ ...meta, total: 0, paths: [] })), /remain unknown/);
  assert.equal(pathCounts({ ...meta, total: 1 }), undefined);
  assert.equal(pathCounts({ ...meta, paths: ["a", null] }), undefined);
  assert.equal(pathCounts({ ...meta, shape: "text" }), undefined);
});

test("offer scope-matched counts only to the authorized lead, not to siblings", () => {
  const c = new Collaboration();
  query(c, "explorer");
  assert.equal(c.counts("explorer", "**/*.sql"), undefined);
  c.finish("explorer", true);
  assert.equal(c.counts("explorer", "summary"), undefined);
  const counts = c.counts("explorer", "Files matching **/*.sql");
  assert.match(counts[0].note, /3 file matches across 2/);
  const result = { stopReason: "completed", output: "Files matching **/*.sql" };
  assert.ok(!JSON.parse(publicResult(result, false, false, undefined, counts)).nativeCounts);
  assert.deepEqual(JSON.parse(publicResult(result, false, false, { ref: "r" }, counts)).nativeCounts, counts);
  assert.doesNotMatch(query(c, "sibling"), /worker/);
  assert.doesNotMatch(c.summary(), /private|explorer|sql/);
});

test("re-check native results: identical vs conflicting, stale, denied, or changed scope", () => {
  for (const state of ["match", "new", "denied", "blocked", "restart", "other", "edit", "cancel"]) {
    const c = new Collaboration();
    query(c, "a");
    c.finish("a", state !== "blocked");
    if (state === "edit") c.changed();
    if (state === "restart") c.begin("a");
    if (state === "cancel") c.reset();
    const msg = query(c, "main", {
      body: state === "new" ? "different" : undefined,
      allowed: state !== "denied", cwd: state === "other" ? "/two" : undefined,
    });
    if (state === "match") assert.match(msg, /matched a completed worker/);
    else if (state === "new") assert.match(msg, /different result/);
    else assert.doesNotMatch(msg, /worker/);
  }
});

test("web and document evidence compares exact arguments, including range and source", () => {
  for (const [name, args] of [["web_fetch", {url:"https://example.test"}], ["read",{file_path:"notes",offset:1}], ["session_read",{id:"abc"}]]) {
    const c = new Collaboration();
    c.observe("a",false,"cwd",name,args,"answer");
    c.finish("a",true);
    assert.equal(c.observe("x",true,"cwd",name,{...args,offset:2},"answer",undefined,()=>true),"");
    assert.match(c.observe("x",true,"cwd",name,args,"answer",undefined,()=>true), /matched/);
  }
});

test("edit guidance is scoped to one author and file, issued once", () => {
  const c = new Collaboration();
  assert.equal(c.editing("a","a"),"");
  assert.equal(c.editing("b","a"),"");
  assert.match(c.editing("b","a"),/Consolidate/);
  assert.equal(c.editing("b","a"),"");
});

const fs = {
  resolve: async (p) => ({ targetKey: p === "link" ? "/elsewhere" : "/repo/" + p }),
  contains: (_, child) => child.targetKey.startsWith("/repo/"),
  listDir: async () => [
    { type:"directory", name:".hidden" }, { type:"directory", name:"empty" },
    { type:"symlink", name:"link" },
    ...Array.from({length:110},(_,i)=>({type:"file", name:"f"+i})),
  ],
};
const list = (p, start=0, signal = new AbortController().signal) => directoryPage(fs, "/repo", p, start, signal);
test("direct inventory includes empty and dot folders, totals stay stable across pages", async () => {
  const a=JSON.parse(await list(".")), b=JSON.parse(await list(".",a.nextOffset));
  assert.equal(a.files,110);
  assert.equal(a.directories,2);
  assert.equal(a.other,1);
  assert.equal(a.entries[0].name,".hidden");
  assert.equal(b.total,113);
  assert.equal(b.nextOffset,null);
  assert.equal(new Set([...a.entries,...b.entries].map(x=>x.name)).size,113);
  assert.deepEqual(paths({name:"omo_directory",arguments:{path:"src"}}),["src"]);
  assert.equal(canRead("omo_directory"),true);
});
test("reject traversal, foreign targets, invalid offsets and aborted inventory", async () => {
  for(const p of ["../x","sub/../x","/tmp","C:\\users","~","\\\\server","link",""]) await assert.rejects(list(p));
  await assert.rejects(list(".", -1));
  await assert.rejects(list(".", 0, AbortSignal.abort()));
});

function groupedFs(names, list) {
  return {
    resolve: async p => ({ targetKey: p === "data/escape" ? "/foreign" : "/repo/" + p }),
    contains: (root, t) => t.targetKey.startsWith(root.targetKey.replace(/\.$/, "")),
    listDir: async t => t.targetKey === "/repo/data"
      ? [...names.map(name => ({ name, type: "directory" })),
         { name: "link", type: "symlink" }, { name: "root.ts", type: "file" }]
      : list(t.targetKey),
  };
}
const group = async (vfs, offset = 0, suffix = ".ts", signal = new AbortController().signal) =>
  JSON.parse(await directoryPage(vfs, "/repo", "data", offset, signal, suffix)).grouped;
test("grouped inventory counts occurrences, distinct containers, and zero groups in the same scope", async () => {
  const inspected = [];
  const host = groupedFs(["x", "y", "z"], p => {
    inspected.push(p);
    const names = { x: ["one.ts", "two.TS", "three.tsx"], y: ["test.ts"], z: [] };
    return [...names[p.at(-1)].map(name => ({ name, type: "file" })),
      { type: "directory", name: "more.ts" }, { type: "symlink", name: "also.ts" }];
  });
  const result = await group(host);
  assert.equal(result.matchingFiles, 3);
  assert.equal(result.directoriesWithMatches, 2);
  assert.equal(result.directoriesWithoutDirectMatches, 1);
  assert.equal(result.complete, true);
  assert.deepEqual(result.exceptionsToOneMatch, [
    { name: "x", matchingFiles: 2 }, { name: "z", matchingFiles: 0 },
  ]);
  assert.deepEqual(inspected, ["/repo/data/x", "/repo/data/y", "/repo/data/z"]);
});
test("grouped inventory limits scope, separates missing from empty, and propagates cancellation", async () => {
  const seen = [];
  const host = groupedFs(["escape", "broken", "empty", "../bad"], p => {
    seen.push(p);
    if (p.endsWith("/broken")) throw Error("private diagnostic");
    return [];
  });
  const result = await group(host);
  assert.equal(result.complete, false);
  assert.equal(result.unknownDirectories, 3);
  assert.equal(result.directoriesWithoutDirectMatches, 1);
  assert.doesNotMatch(JSON.stringify(result), /private diagnostic/);
  assert.deepEqual(seen, ["/repo/data/broken", "/repo/data/empty"]);
  for (const suffix of ["*", "../file", ".txt/", ".a\\b", "", null, ".a?"])
    await assert.rejects(group(host, 0, suffix));
  const ctrl = new AbortController();
  await assert.rejects(group(groupedFs(["a"], () => {
    ctrl.abort();
    return [];
  }), 0, ".ts", ctrl.signal), { name: "AbortError" });
});
test("a grouped page never claims to cover folders from another page", async () => {
  const host = groupedFs(Array.from({length: 125}, (_, i) => "d" + i), () => []);
  const first = await group(host), last = await group(host, 100);
  assert.equal(first.complete || last.complete, false);
  assert.equal(first.inspectedDirectories, 100);
  assert.equal(first.inspectedDirectories + last.inspectedDirectories, 125);
});
test("numeric evidence prompts stay local, deduplicated and independent of shell output text", () => {
  const c = new Collaboration();
  const check = (id, command, body) =>
    c.observe(id, false, "/repo", "pwsh", { command }, body);
  assert.equal(check("a", "Get-Date", "total=0"), "");
  assert.match(check("a", "$rows.Count", "51"), /unit and scope/);
  assert.equal(check("a", "$rows.Count", "51"), "");
  const msg = check("a", "$rows.Count", "0\n + CategoryInfo : secret");
  assert.match(msg, /diagnostics/);
  assert.doesNotMatch(msg, /secret/);
  assert.match(c.observe("b", false, "/repo", "bash", { command: "wc -l" }, "12"), /groups/);
});

test("scope and run evidence carry through reviews without injecting workflow text", () => {
  const review = new Verification("复核多个平台的验收结果与测试数量");
  assert.match(review.guide, /unit and scope/);
  assert.match(review.guide, /unfiltered scope/);
  assert.match(review.guide, /same revision and environment/);
  const input = "jobs:\n  run: private test";
  const first = review.evidenceBoundary("a", input);
  assert.match(first, /配置证据/);
  assert.doesNotMatch(first, /private/);
  assert.equal(review.evidenceBoundary("a", input), "");
  assert.equal(review.evidenceBoundary("b", input), first);
  assert.equal(new Verification("这个工作流何时运行").evidenceBoundary("a", input), "");
  assert.equal(review.evidenceBoundary("c", "<content>\n8: jobs:\n9:   test:"), first);
  assert.equal(review.evidenceBoundary("d", "14#FZ|    runs-on: ubuntu-latest"), first);
  assert.equal(review.evidenceBoundary("e", "1: Eligible jobs: 2"), "");
});

test("uncertain replacement asks for a fresh read, never a shell fallback or a permission bypass", () => {
  const diagnostic = 'Error: cannot write "note.md": ReplaceFileW EIO (Win32 1175)';
  assert.equal(replacementUncertain("write", diagnostic), true);
  assert.equal(replacementUncertain("edit", "EBUSY: rename"), true);
  assert.equal(replacementUncertain("read", diagnostic), false);
  assert.equal(replacementUncertain("write", diagnostic + " Permission denied"), false);
  assert.equal(replacementUncertain("apply_patch", "rename: EPERM"), false);
  assert.equal(replacementUncertain("write", "ENOENT"), false);
  assert.match(replacementGuide, /Read the affected file again/);
  assert.match(replacementGuide, /Never delete/);
  assert.match(nativeToolGuide(["edit", "write"]), /targeted native edit/);
});
