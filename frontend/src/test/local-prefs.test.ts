import { beforeEach, describe, expect, it, vi } from "vitest";
import { readComposerPrefs, writeComposerPrefs } from "../lib/local-prefs";

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
  clear: () => memory.clear(),
};

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("localStorage", storage);
});

describe("composer preferences in local storage", () => {
  it("round-trips the expiration, reading time and cancel choice", () => {
    writeComposerPrefs({ ttlSeconds: 900, viewSeconds: 30, revocable: false });
    expect(readComposerPrefs()).toEqual({ ttlSeconds: 900, viewSeconds: 30, revocable: false });
  });

  it("ignores durations outside the allowed range and ignores extra fields", () => {
    localStorage.setItem("linkr.prefs.v1", JSON.stringify({ ttlSeconds: 1, viewSeconds: 60, revocable: true, message: "secret" }));
    expect(readComposerPrefs()).toEqual({ viewSeconds: 60, revocable: true });
  });
});
