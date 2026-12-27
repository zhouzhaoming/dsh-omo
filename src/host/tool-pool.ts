// Only OMO registrations go through this pool. DSH, MCP and already installed
// tools are not candidates for removal. Team tools can appear mid-session.
export function scopedTools<T extends { name: string }>(
  register: (tool: T) => () => void,
  limit: number | undefined,
  trim: (tools: Record<string, T>, max: number) => void,
  blocked?: (name: string) => boolean,
) {
  const candidates = new Map<string, T>();
  const active = new Map<string, () => void>();
  let ready = false;
  const sync = () => {
    if (!ready) return;
    const selected = Object.fromEntries(candidates);
    if (limit !== undefined) trim(selected, limit);
    for (const [name, off] of active) {
      if (Object.hasOwn(selected, name)) continue;
      active.delete(name);
      off();
    }
    for (const [name, tool] of Object.entries(selected)) {
      if (!active.has(name)) active.set(name, register(tool));
    }
  };
  return {
    add(tool: T) {
      // Hidden tools must not consume a slot before the project limit is applied.
      if (blocked?.(tool.name)) return () => {};
      const key = tool.name === "subagent" ? "task" : tool.name;
      if (candidates.has(key)) throw Error("Duplicate OMO tool: " + tool.name);
      candidates.set(key, tool);
      sync();
      return () => {
        if (candidates.get(key) !== tool) return;
        candidates.delete(key);
        sync();
      };
    },
    mount() {
      ready = true;
      try {
        sync();
      } catch (error) {
        this.dispose();
        throw error;
      }
    },
    dispose() {
      ready = false;
      candidates.clear();
      for (const off of active.values()) off();
      active.clear();
    },
  };
}
