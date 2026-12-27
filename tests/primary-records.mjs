import assert from "node:assert/strict";
import { basename, join } from "node:path";
import { readFileSync, readdirSync } from "node:fs";
import { zstdDecompressSync } from "node:zlib";

export const models = {
  SISYPHUS: ["omo-think", "high"],
  HEPHAESTUS: ["omo-think", "low"],
  PROMETHEUS: ["gpt-5.5-omo-test", "medium"],
  ATLAS: ["gpt-5.5-omo-test", "high"],
};

export function primaryRecords(home) {
  const read = (...parts) => readFileSync(join(home, ...parts), "utf8");
  const lines = (text) => text.trim().split(/\r?\n/).map(JSON.parse);
  const fixture = lines(read("fixture.jsonl")).filter((r) => r.tools.length);
  const roles = JSON.parse(read("storages", "dsh_omo.json")).tables.sessions;
  const sessions = [];
  const dir = join(home, "sessions");
  for (const file of readdirSync(dir, { recursive: true }).filter(
    (f) => basename(f) === "session.v4.jsonl.zstd",
  )) {
    const [header, ...events] = lines(
      zstdDecompressSync(readFileSync(join(dir, file))).toString(),
    );
    const get = (type) =>
      events.filter((e) => e.type === type).map((e) => e.data);
    if (!get("request/header").length) continue;
    const user = JSON.stringify(get("user/message"));
    const tag = user.match(/OMO_TEST_DSH_(?:LEAD|MEMBER|JOBKID)_[A-Z_]+/)?.[0];
    sessions.push({ header, get, tag, user });
  }
  function records(tag) {
    const rows = fixture.filter((r) => r.tag === tag);
    assert.ok(rows.length, tag + " never requested");
    for (const r of rows) {
      assert.ok(r.omo && !r.legacy && !r.ulw_transport && !r.goal, tag);
      assert.equal(r.ulw_waves, 0, tag);
    }
    return rows;
  }
  return { read, sessions, records, roles };
}
