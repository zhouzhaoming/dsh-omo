import { createHash } from "node:crypto";
import { aggregateCheck, countNote, pathCounts } from "./inspection.ts";

type Sample = {
  owner: string;
  digest: string;
  released: boolean;
  count?: ReturnType<typeof pathCounts>;
  pattern?: string;
};
const lookup = /^(read|glob|grep|omo_directory|web_fetch|webfetch|web_search|session_search|session_read)$/;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

// One Delivery, never a cache of tool output. A lookup always goes through
// the native permission and execution pipeline, even when arguments repeat.
export class Collaboration {
  private samples = new Map<string, Sample>();
  private notices = new Set<string>();
  private repeated = 0;
  private divergent = 0;
  private counted = 0;
  private lastEdit?: string;

  reset() {
    this.samples.clear();
    this.notices.clear();
    this.lastEdit = undefined;
  }
  begin(owner: string) {
    for (const [key, sample] of this.samples)
      if (sample.owner === owner) this.samples.delete(key);
  }
  finish(owner: string, publish: boolean) {
    if (!publish) return this.begin(owner);
    for (const sample of this.samples.values())
      if (sample.owner === owner) sample.released = true;
  }
  changed() {
    this.samples.clear();
  }
  editing(owner: string, file: string) {
    const current = hash(JSON.stringify([owner, file]));
    const repeat = this.lastEdit === current;
    this.lastEdit = current;
    if (!file || !repeat || this.notices.has("edit")) return "";
    this.notices.add("edit");
    return "Consolidate remaining edits to the same file in one precise patch if safe. Check the final diff once. Do not rewrite unrelated sections.";
  }
  observe(
    owner: string, parent: boolean, cwd: string, name: string,
    args: Record<string, unknown>, body: string, meta?: Parameters<typeof pathCounts>[0],
    allowed?: (id: string) => boolean,
  ): string {
    if (!body || !cwd) return "";
    const check = aggregateCheck(name, args.command ?? args.cmd, body);
    if (check) {
      const tag = (check.suspect ? "diagnostics:" : "units:") + owner;
      if (this.notices.has(tag)) return "";
      this.notices.add(tag);
      return check.message;
    }
    if (!lookup.test(name)) return "";
    const key = hash(JSON.stringify([cwd, name, Object.entries(args).sort(([a], [b]) =>
      a < b ? -1 : a === b ? 0 : 1)]));
    const prior = this.samples.get(key);
    const count = name === "glob" ? pathCounts(meta) : undefined;
    // No filenames, arguments, free text or model claims in trusted notes.
    const pattern = count && typeof args.pattern === "string" &&
      !args.path && /^[\w.*?/\\-]{1,128}$/.test(args.pattern) && args.pattern.includes("*")
      ? args.pattern : undefined;
    const digest = hash(body + "\0" + JSON.stringify(count));
    if (this.samples.size >= 256 && !prior)
      this.samples.delete(this.samples.keys().next().value!);
    this.samples.set(key, { owner, digest, count, pattern, released: false });
    if (count) this.counted++;
    if (parent && prior?.released && prior.owner !== owner && allowed?.(prior.owner)) {
      const same = prior.digest === digest;
      if (same) this.repeated++;
      else this.divergent++;
      const note = same ? "reuse" : "conflict";
      if (!this.notices.has(note)) {
        this.notices.add(note);
        return same
          ? "This check matched a completed worker's exact lookup and output. Reuse its supported conclusions. Verify only unresolved or high-risk items with a different test."
          : "The same worker lookup returned a different result. Check freshness, scope or ordering before relying on it. Keep unresolved differences explicit.";
      }
    }
    if (!count) return "";
    if (count.matches === 0) {
      if (this.notices.has("empty:" + owner)) return "";
      this.notices.add("empty:" + owner);
    } else if (count.complete && count.matches < 2) return "";
    return countNote(count);
  }

  // Attach only native counts identifiable in this worker's delivered report.
  // Never forward source contents, arbitrary query text or other agents' data.
  counts(owner: string, report: string) {
    const rows = new Map<string, string | null>();
    for (const s of this.samples.values()) {
      if (s.owner !== owner || !s.released || !s.count || !s.pattern ||
          !report.includes(s.pattern)) continue;
      const fact = countNote(s.count);
      const previous = rows.get(s.pattern);
      rows.set(s.pattern, previous === undefined || previous === fact ? fact : null);
    }
    const visible = [...rows].filter(([, v]) => v).slice(0, 4)
      .map(([pattern, note]) => ({ pattern, note }));
    return visible.length ? visible : undefined;
  }
  summary() {
    if (!this.counted && !this.repeated && !this.divergent) return "";
    return `取证统计 · 文件匹配计数 ${this.counted} 次，主代理重复同结果 ${this.repeated} 次，同查询结果变化 ${this.divergent} 次`;
  }
}
