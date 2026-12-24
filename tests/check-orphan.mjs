import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export function checkOrphan(record) {
  assert.deepEqual(record.original, record.after);
  const keys = ["EMPTY", "GONE", "KEEP", "PEER"];
  assert.deepEqual(Object.keys(record.original).sort(), keys);
  for (const key of keys) {
    const row = record.original[key];
    assert.equal(row.state, "active");
    assert.equal(row.owned, true);
    assert.equal(row.at, null);
    assert.equal(new Set(row.members).size, 2);
    assert.ok(row.team);
    for (const log of row.logs) assert.match(log, /^[0-9A-F]{64}$/);
    for (const phase of [
      "hookOff",
      "teamOff",
      "roleOff",
      "enabled",
      "reopen",
    ]) {
      const closed = key === "GONE" && ["enabled", "reopen"].includes(phase);
      const observed = record[phase][key];
      const expected = structuredClone(row);
      if (["GONE", "EMPTY"].includes(key)) expected.logs[0] = "missing";
      if (["PEER", "EMPTY"].includes(key)) expected.logs[1] = "missing";
      if (closed) {
        expected.state = "deleted";
        expected.owned = false;
        assert.ok(record.enabled.GONE.at > 0);
        expected.at = record.enabled.GONE.at;
      }
      if (phase === "reopen" && key === "KEEP") {
        assert.match(observed.logs[0], /^[0-9A-F]{64}$/);
        assert.notEqual(observed.logs[0], row.logs[0]);
        expected.logs[0] = observed.logs[0];
      }
      assert.deepEqual(observed, expected, phase + " " + key);
    }
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  checkOrphan(
    JSON.parse(readFileSync(join(process.argv[2], "orphan.json"), "utf8")),
  );
  console.log(
    "Verified team retention and missing-lead cleanup in two disposable DSH profiles",
  );
}
