export type SyncState = "ready" | "retrying" | "failed";

export function connectionError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /failed to fetch|networkerror|network request failed|load failed|has no active connection|connection (?:reset|closed|lost)|(?:timed? out|timeout)|ERR_(?:NETWORK|CONNECTION|INTERNET)|HTTP (?:408|502|503|504)\b/i.test(
    message,
  );
}

const delays = [400, 1200, 3000];

// One reader per resource and session. A new generation supersedes both
// late RPC replies and retries scheduled before a role switch or reconnect.
export function syncReader<T>(
  read: () => Promise<T>,
  apply: (value: T) => void,
  status: (state: SyncState) => void,
) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: SyncState = "ready";
  function invalidate() {
    generation++;
    clearTimeout(timer);
  }
  function setState(next: SyncState) {
    state = next;
    status(next);
  }
  function attempt(id: number, retry: number) {
    const fail = (error: unknown) => {
      if (id !== generation) return;
      invalidate();
      if (retry >= delays.length || !connectionError(error)) {
        setState("failed");
        return;
      }
      setState("retrying");
      timer = setTimeout(() => attempt(generation, retry + 1), delays[retry]);
    };
    timer = setTimeout(() => fail(new Error("timeout")), 10000);
    read().then((value) => {
      if (id !== generation) return;
      invalidate();
      apply(value);
      setState("ready");
    }, fail);
  }
  function refresh() {
    invalidate();
    attempt(generation, 0);
  }
  return {
    refresh,
    invalidate,
    recover() {
      if (state !== "ready") refresh();
    },
  };
}
