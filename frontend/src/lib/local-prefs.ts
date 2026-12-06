// Browser-local preferences only. Never put a message, password, link key,
// access token or ciphertext in here. Chrome stores this in localStorage.

import { isValidTtl, isValidView } from "../../frontend/linkr/secret/rules";

const KEY = "linkr.prefs.v1";

export type ComposerPrefs = {
  ttlSeconds: number;
  viewSeconds: number;
  revocable: boolean;
};

export function readComposerPrefs(): Partial<ComposerPrefs> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Partial<ComposerPrefs>;
    const prefs: Partial<ComposerPrefs> = {};
    if (typeof data.ttlSeconds === "number" && isValidTtl(data.ttlSeconds)) prefs.ttlSeconds = data.ttlSeconds;
    if (typeof data.viewSeconds === "number" && isValidView(data.viewSeconds)) prefs.viewSeconds = data.viewSeconds;
    if (typeof data.revocable === "boolean") prefs.revocable = data.revocable;
    return prefs;
  } catch {
    return {};
  }
}

export function writeComposerPrefs(prefs: ComposerPrefs) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify({
      ttlSeconds: prefs.ttlSeconds,
      viewSeconds: prefs.viewSeconds,
      revocable: prefs.revocable,
    }));
  } catch {
    // Private mode or a full disk: the composer still works for this visit.
  }
}
