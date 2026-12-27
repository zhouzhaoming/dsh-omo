import { createHash } from "node:crypto";
import { formalText } from "./child-result.ts";

// References contain no source evidence. A later context pruner must not
// treat one of them as a replacement for the full result it points to.
export const reuseNotice = {
  skill: "The same skill is already active in this session. Reuse its instructions and the currently available native tools.",
  result: "This result is identical to your recent request for the same source and range. Reuse the previous result. If it is no longer in context, request the missing range or repeat once for full text.",
};

// DSH may notify the parent after a synchronous sendMessage result has
// already been handed to it. Match only that child's exact final text.
export class ReceiptEchoes {
  private pending = new Map<string, string>();
  reset(id: string) {
    this.pending.delete(id);
  }
  remember(id: string, blocks: unknown) {
    const text = formalText(blocks);
    if (text.trim())
      this.pending.set(id, createHash("sha256").update(text).digest("hex"));
  }
  settle<T extends { type: string; text?: string }>(id: string, content: T[]) {
    const visible = content.filter((x) => x.type !== "reasoning");
    const key = this.pending.get(id);
    if (!key || visible.length < 2) return visible;
    // Keep the native summary block, including its child link. No fuzzy
    // matching, and don't drop media or unexpected extra content.
    const tail = visible.slice(1);
    if (tail.some((x) => x.type !== "text")) return visible;
    const body =
      tail[0].text?.trim() === "Its closing message:" ? tail.slice(1) : tail;
    if (createHash("sha256").update(formalText(body)).digest("hex") === key) {
      this.reset(id);
      return visible.slice(0, 1);
    }
    return visible;
  }
}

// A bounded per-agent window. Host effects, approvals and the full first
// result are preserved. Only suppress identical, recently delivered bodies.
// Always let an intentional third call recover the full text.
export class RecentBodies {
  private seen = new Map<string, number>();
  private step = 0;
  clear() {
    this.seen.clear();
  }
  repeat(name: string, args: Record<string, unknown>, body: string) {
    this.step++;
    if (
      [
        "compress",
        "edit",
        "apply_patch",
        "multiedit",
        "write",
        "write_file",
        "edit_file",
        "pwsh",
        "bash",
      ].includes(name)
    ) {
      this.clear();
      return false;
    }
    const skill = name === "skill";
    if (!skill && !["read", "web_fetch", "webfetch"].includes(name))
      return false;
    if (skill && (args.args || args.arguments)) return false;
    if (body.length < (skill ? 200 : 2000)) return false;
    const key = createHash("sha256")
      .update(JSON.stringify([name, args]))
      .update(body)
      .digest("hex");
    const prior = this.seen.get(key);
    this.seen.delete(key);
    if (prior !== undefined && this.step - prior <= (skill ? 32 : 8))
      return true;
    if (this.seen.size >= 32) this.seen.delete(this.seen.keys().next().value!);
    this.seen.set(key, this.step);
    return false;
  }
}
