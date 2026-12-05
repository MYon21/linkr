import { createMemoryStore, type SecretStore } from "./memory-store";

let singleton: SecretStore | undefined;
let cleanupTimer: ReturnType<typeof setInterval> | undefined;

/**
 * One process shares this store. Reveal and revoke run synchronously, so two
 * requests on the same server cannot both receive a payload.
 *
 * `LINKR_STORE=sqlite` selects the SQLite transaction store. That module uses
 * Node builtins and is loaded only when selected, so the default build does not
 * require them. Multiple server processes still need one shared database.
 */
export async function getStore(): Promise<SecretStore> {
  if (singleton) return singleton;
  if (process.env["LINKR_STORE"] === "sqlite") {
    const { createSqliteStore } = await import("./sqlite-store");
    singleton = createSqliteStore();
  } else {
    singleton = createMemoryStore();
  }
  cleanupTimer ??= setInterval(() => singleton?.cleanup(Date.now()), 60_000);
  cleanupTimer.unref?.();
  return singleton;
}

export function useStore(store: SecretStore) {
  singleton = store;
}
