/** Reserve synchronously, including while native descendant lookup is pending. */
export class ChildResumeGate {
  private pending = new Set<string>();
  private submitted = new WeakMap<object, Set<string>>();
  async run<T>(
    id: string,
    prompt: string,
    step: object | undefined,
    send: () => Promise<T>,
  ): Promise<T> {
    if (this.pending.has(id)) throw Error("该子会话正在续接。");
    if (step) {
      const seen = this.submitted.get(step) ?? new Set<string>();
      const key = JSON.stringify([id, prompt]);
      if (seen.has(key)) throw Error("本轮已提交相同的子会话续接请求。");
      seen.add(key);
      this.submitted.set(step, seen);
    }
    this.pending.add(id);
    try {
      return await send();
    } finally {
      this.pending.delete(id);
    }
  }
}
