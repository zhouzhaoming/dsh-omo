// A disposed DSH agent may still have a durable session. A provider outage
// must never be interpreted as a deletion or an invitation to cancel work.
type Presence = "exists" | "missing" | "unknown";
interface Snapshot {
  header: { id: string; parentSession?: string; origin?: string };
}
interface Persistence {
  stat(id: string): Promise<Snapshot | undefined>;
}
export interface SessionPresence {
  live(id: string): boolean;
  provider(): Persistence | undefined;
}
export async function presence(
  host: SessionPresence,
  id: string,
): Promise<Presence> {
  try {
    if (host.live(id)) return "exists";
    const store = host.provider();
    if (!store) return "unknown";
    const snapshot = await store.stat(id);
    if (host.live(id)) return "exists";
    if (host.provider() !== store) return "unknown";
    if (snapshot === undefined) return "missing";
    return snapshot.header.id === id ? "exists" : "unknown";
  } catch {
    return "unknown";
  }
}

interface Membership {
  leadSessionId: string;
  members: readonly { sessionId: string }[];
}
export async function orphaned(host: SessionPresence, team: Membership) {
  const root = team.leadSessionId;
  const ids = team.members.map((m) => m.sessionId);
  const idle = () => ids.every((id) => !host.live(id));
  if (!ids.includes(root) || new Set(ids).size !== ids.length || !idle())
    return false;
  const store = host.provider();
  if (!store || (await presence(host, root)) !== "missing") return false;
  // At least one persisted, matching direct child proves this provider owns
  // the run. Never close a team just because an empty profile was selected.
  let evidence = false;
  for (const child of ids) {
    if (child === root) continue;
    const snapshot = await store.stat(child);
    if (!snapshot) continue;
    const h = snapshot.header;
    if (h.id !== child || h.parentSession !== root || h.origin !== "subagent")
      return false;
    evidence = true;
  }
  return (
    evidence &&
    (await presence(host, root)) === "missing" &&
    host.provider() === store &&
    idle()
  );
}
