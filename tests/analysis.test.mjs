import assert from "node:assert/strict";
import test from "node:test";
import {
  analysisDocument,
  analysisGuide,
  analysisRole,
  bindAnalysisShell,
} from "../src/host/analysis.ts";
import { canRead } from "../src/host/policy.ts";
import { hostShell } from "../src/host/platform.ts";

test("document extraction is scoped to the three specialists and native temporary text formats", () => {
  for (const role of ["explore", "librarian", "multimodal-looker"])
    assert.ok(analysisRole(role));
  for (const role of ["oracle", "momus", "metis", "off", "custom"])
    assert.ok(!analysisRole(role));
  for (const name of [
    "document_render",
    "document_convert",
    "document_recalculate",
    hostShell(),
  ])
    assert.equal(canRead(name), false, name);
  for (const ext of ["doc", "DOCX", "odt", "xls", "XLSX", "ods"]) {
    const format = /^(doc|odt)/i.test(ext) ? "txt" : "csv";
    const input = "资料." + ext;
    assert.ok(analysisDocument("document_convert", { input, format }));
    assert.ok(!analysisDocument("document_convert", { input, format: "pdf" }));
    assert.ok(
      !analysisDocument("document_convert", { input, format, output: input }),
    );
    assert.ok(
      !analysisDocument("document_convert", {
        input,
        format: format === "csv" ? "txt" : "csv",
      }),
    );
  }
  assert.ok(
    analysisDocument("document_render", { input: "doc.pdf", pages: [1] }),
  );
  assert.ok(
    analysisDocument("document_render", {
      input: "x.xlsx",
      sheet: "表",
      range: "A1:H5",
    }),
  );
  assert.ok(
    !analysisDocument("document_render", { input: "a.pdf", output: "x" }),
  );
  assert.ok(!analysisDocument("document_recalculate"));
  assert.ok(
    !analysisDocument("document_convert", {
      input: "a.docx.png",
      format: "txt",
    }),
  );
  assert.ok(!analysisDocument("document_convert", {}));
  assert.ok(!analysisDocument("cua_run_code"));
});

test("ordinary children get an activation hint only until Office tools appear", () => {
  const first = analysisGuide(["skill", "read"], true);
  assert.match(first, /skill\(name="office"\).*load_skills/);
  assert.doesNotMatch(first, /shell/);
  assert.equal(analysisGuide(["skill"], false), "");
  assert.equal(analysisGuide(["read"], true), "");
  const next = analysisGuide(["skill", "document_convert", hostShell()], true);
  assert.doesNotMatch(next, /skill\(|document_render/);
  assert.match(next, /temporary file/);
  assert.match(next, /read-only DSH shell/);
});

test("DSH shell binding requires the matching child, executor and an effective read-only policy", () => {
  const definition = {};
  const log = [];
  let mode = "workspace-write";
  const session = {
    header: { parentSession: "main" },
    append: (type, data) => log.push({ type, ...data }),
  };
  const services = () => ({
    shell: { sandboxMode: "workspace-write" },
    policy: {
      resolve: (req) => {
        assert.equal(req.session, session);
        return { mode };
      },
    },
  });
  const bind = (parent = "main", get = services) =>
    bindAnalysisShell(session, parent, get, definition);
  assert.equal(bind("foreign"), undefined);
  assert.equal(bind("", services), undefined);
  assert.equal(
    bind("main", () => ({})),
    undefined,
  );
  assert.equal(
    bind("main", () => ({ policy: services().policy })),
    undefined,
  );
  assert.equal(
    bind("main", () => ({ shell: services().shell })),
    undefined,
  );
  assert.equal(
    bind("main", () => ({ ...services(), remote: true })),
    undefined,
  );
  assert.equal(log.length, 0);
  // A host that ignores sandbox/mode cannot opt in by exposing a shell.
  assert.equal(bind(), undefined);
  assert.deepEqual(log, [
    { type: "sandbox/mode", mode: "read-only", source: "delegation" },
  ]);
  mode = "read-only";
  const bound = bind();
  assert.equal(log.length, 1);
  const call = {
    name: hostShell(),
    definition,
    arguments: { command: "python -B probe.py" },
  };
  assert.ok(bound.permits(call));
  for (const extra of [
    { run_in_background: true },
    { sandbox_permissions: "workspace-write" },
    { justification: "upgrade" },
    { host: "remote" },
  ])
    assert.ok(
      !bound.permits({ ...call, arguments: { ...call.arguments, ...extra } }),
    );
  for (const extra of [{ host: {} }, { name: "run_code" }, { definition: {} }])
    assert.ok(!bound.permits({ ...call, ...extra }));
  mode = "danger-full-access";
  assert.equal(bound.permits(call), false);
});
