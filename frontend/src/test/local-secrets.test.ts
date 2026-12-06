import { beforeEach, describe, expect, it, vi } from "vitest";
import { peekSealed, revealSealed, revokeSealed, saveSealed } from "../lib/local-secrets";

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
  clear: () => memory.clear(),
};

const record = {
  ciphertext: "Y2lwaGVy",
  iv: "AAAAAAAAAAAA",
  kdfSalt: null,
  accessHash: "a".repeat(64),
  revokeHash: "b".repeat(64),
  viewSeconds: 60,
  expiresAt: Date.now() + 60_000,
  serverAck: false,
};

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("localStorage", storage);
});

describe("sealed secrets in local storage", () => {
  it("keeps a secret until the matching access hash reveals it once", () => {
    saveSealed("id-1", record);
    expect(peekSealed("id-1")?.viewSeconds).toBe(60);
    expect(revealSealed("id-1", "c".repeat(64)).status).toBe("denied");
    expect(peekSealed("id-1")).not.toBeNull();
    const opened = revealSealed("id-1", record.accessHash);
    expect(opened.status).toBe("ok");
    expect(peekSealed("id-1")).toBeNull();
  });

  it("cancels only with the matching revoke hash", () => {
    saveSealed("id-1", record);
    expect(revokeSealed("id-1", "c".repeat(64))).toBe(false);
    expect(revokeSealed("id-1", record.revokeHash)).toBe(true);
    expect(revealSealed("id-1", record.accessHash).status).toBe("unavailable");
  });
});
