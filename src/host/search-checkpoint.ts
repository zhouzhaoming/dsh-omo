// One read-only investigation, one activation. Count completed batches,
// not calls in a batch. Keep source keys, never the document or query.
// A change of source breaks a streak. Repeated access alone is only a
// warning: a long investigation can legitimately need many small ranges.
export class SearchCheckpoint {
  private seen = new Set<string>();
  private recent: boolean[] = [];
  private scanned = 0;
  private scanSize = 0;
  private data = 0;
  private touched = false;
  private fresh = false;
  private batches = 0;
  private advised = false;
  private pending = false;
  private finished = false;
  private coverage = new Map<string, [number, number][]>();
  private repeats = 0;
  private lookups = 0;
  private pages = 0;
  private accessFailed = false;
  private response = false;
  private emptyBatches = 0;
  private readonly role: "explore" | "librarian";
  constructor(role: "explore" | "librarian") {
    this.role = role;
  }

  failed(name: string) {
    if (this.finished || this.role !== "librarian") return;
    if (name === "web_fetch" || /__query[-_]docs$/i.test(name))
      this.touched = this.accessFailed = true;
  }

  observe(name: string, args: Record<string, unknown>, size: number) {
    if (this.finished || size <= 0) return;
    const local = this.role === "explore";
    let key: string;
    if (local) {
      if (name === "grep" || name === "glob") {
        this.scanned++;
        this.scanSize += size;
        this.touched = true;
        return;
      }
      if (name !== "read" || typeof args.file_path !== "string") return;
      key = args.file_path;
      const from = Math.max(1, Number(args.offset) || 1);
      const to = from + Math.max(1, Number(args.limit) || 1);
      const ranges = this.coverage.get(key) ?? [];
      if (ranges.some(([lo, hi]) => lo <= from && hi >= to)) this.repeats++;
      else if (ranges.length < 32 && this.coverage.size < 96) {
        // Reading the next page is forward progress even within one file.
        if (ranges.some(([, end]) => end === from)) this.fresh = true;
        ranges.push([from, to]);
        this.coverage.set(key, ranges);
      }
    } else {
      // Success on a different search tool also breaks a failure streak.
      this.response = true;
      const provider = /__query[-_]docs$/i.test(name);
      const target = provider
        ? (args.libraryId ??
          args.library_id ??
          args.context7CompatibleLibraryID)
        : args.url;
      if (typeof target !== "string" || !target.length) return;
      key = name + ":" + target;
      if (provider) this.lookups++;
      if (name === "web_fetch") this.pages++;
    }
    this.touched = true;
    this.data += size;
    if (!this.seen.has(key)) {
      this.fresh = true;
      if (this.seen.size < 96) this.seen.add(key);
    }
  }

  // A checkpoint asks the specialist to deliver its current evidence in
  // the next answer. No interruption or synthetic successful result.
  endStep() {
    if (this.finished) return false;
    if (!this.touched) {
      if (this.response) this.emptyBatches = 0;
      this.response = false;
      return false;
    }
    this.emptyBatches =
      this.accessFailed && !this.response ? this.emptyBatches + 1 : 0;
    this.accessFailed = this.response = false;
    this.recent.push(this.fresh);
    if (this.recent.length > 7) this.recent.shift();
    this.touched = this.fresh = false;
    this.batches++;
    const local = this.role === "explore";
    const stall = this.recent.length === 7 && !this.recent.some(Boolean);
    const returning = local
      ? (this.batches >= 12 ||
          (this.batches >= 5 &&
            this.seen.size >= 3 &&
            this.data + this.scanSize >= 48000)) &&
        (this.scanned >= 5 || this.repeats >= 3) &&
        this.seen.size >= 2 &&
        this.data >= 24000
      : (this.lookups >= 7 && this.batches >= 7 && this.data >= 4000) ||
        (this.pages >= 8 && this.batches >= 3 && this.data >= 24000);
    if (!returning) return false;
    if (!this.advised) {
      this.advised = this.pending = true;
      this.emptyBatches = 0;
      return false;
    }
    if (this.pending || (!stall && this.emptyBatches < 3)) return false;
    this.finished = true;
    return true;
  }

  notice() {
    if (this.finished)
      return "Return the evidence gathered so far to your parent NOW. Include precise locations or source links, the answer and any unverified point. Distinguish gaps from negative findings. Do not claim completion of missing checks.";
    if (!this.pending) return "";
    this.pending = false;
    return (
      "Time to hand back findings. Your parent receives this answer as your result. Include concrete findings, sources and unresolved gaps in this response, never just a progress update or promise to send the report. If a critical fact is missing, use only a targeted check before returning." +
      (this.role === "explore"
        ? " An ignored, hidden or timed-out path is not evidence of absence. Skip generated copies, dependency trees and unrelated samples. Cite only the decisive files and lines."
        : "")
    );
  }
}
