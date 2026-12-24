import test from "node:test";
import assert from "node:assert/strict";
import { orphaned, presence } from "../src/host/session-presence.ts";
const membership = {
  leadSessionId: "root",
  members: [{ sessionId: "root" }, { sessionId: "worker" }],
};
const child = {
  header: { id: "worker", origin: "subagent", parentSession: "root" },
};
const provider = { stat: async (id) => (id === "worker" ? child : undefined) };
const idle = { live: () => false, provider: () => provider };
test("a missing lead requires a persisted direct child and two consistent misses", async () => {
  const seen = [];
  const store = {
    stat: async (id) => {
      seen.push(id);
      return provider.stat(id);
    },
  };
  assert.equal(
    await orphaned({ ...idle, provider: () => store }, membership),
    true,
  );
  assert.deepEqual(seen, ["root", "worker", "root"]);
  for (const fields of [
    { origin: "side" },
    { parentSession: "other" },
    { id: "wrong" },
  ]) {
    const mismatch = {
      stat: async (id) =>
        id === "worker"
          ? { header: { ...child.header, ...fields } }
          : undefined,
    };
    assert.equal(
      await orphaned({ ...idle, provider: () => mismatch }, membership),
      false,
    );
  }
  for (const members of [
    [],
    [...membership.members, { sessionId: "root" }],
    membership.members.slice(0, 1),
    membership.members.slice(1),
  ]) {
    assert.equal(await orphaned(idle, { ...membership, members }), false);
  }
});
test("provider replacement, outage and inconsistent headers never confirm a missing session", async () => {
  const broken = {
      stat: async () => {
        throw Error("offline");
      },
    },
    wrong = { stat: async () => child };
  for (const get of [
    () => undefined,
    () => ({ ...provider }),
    () => {
      throw Error("unavailable");
    },
    () => broken,
    () => wrong,
  ]) {
    assert.equal(await presence({ ...idle, provider: get }, "root"), "unknown");
  }
});
test("reattaching a worker or lead while reading storage vetoes cleanup", async () => {
  for (const id of ["root", "worker"]) {
    let live = false;
    const store = {
      stat: async (key) => {
        if (key === "worker") live = true;
        return provider.stat(key);
      },
    };
    const host = { live: (key) => live && id === key, provider: () => store };
    assert.equal(await orphaned(host, membership), false);
    assert.equal(await presence(host, id), "exists");
  }
  let count = 0;
  const store = {
    stat: async (key) =>
      key === "worker"
        ? child
        : ++count === 2
          ? { header: { id: key } }
          : undefined,
  };
  assert.equal(
    await orphaned({ ...idle, provider: () => store }, membership),
    false,
  );
});
