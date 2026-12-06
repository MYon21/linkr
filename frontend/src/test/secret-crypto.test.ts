import { describe, expect, it } from "vitest";
import { accessTokenFor, openSecret, sealSecret, sha256Hex } from "../../frontend/linkr/secret/crypto";

const content = { from: "Ada", to: "Grace", subject: "Launch code", message: "Line one\nLine two 🔐" };

describe("secret encryption", () => {
  it("round-trips the message, names and subject with only the link key", async () => {
    const s = await sealSecret(content, { password: null, revocable: true });
    expect(s.ciphertext).not.toContain("Ada");
    expect(atob(s.ciphertext.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("Launch");
    const opened = await openSecret({ id: s.id, linkKey: s.linkKey, password: null, kdfSalt: s.kdfSalt, ciphertext: s.ciphertext, iv: s.iv });
    expect(opened).toEqual(content);
  });

  it("gives the server a fingerprint that matches only the right key", async () => {
    const s = await sealSecret(content, { password: null, revocable: false });
    expect(s.revokeHash).toBeNull();
    expect(await sha256Hex(await accessTokenFor(s.id, s.linkKey, null, null))).toBe(s.accessHash);
    const other = await sealSecret(content, { password: null, revocable: false });
    expect(await sha256Hex(await accessTokenFor(s.id, other.linkKey, null, null))).not.toBe(s.accessHash);
    expect(s.accessHash).not.toContain(s.linkKey);
  });

  it("needs the password as well as the link when one is set", async () => {
    const s = await sealSecret(content, { password: "open sesame", revocable: true });
    expect(await sha256Hex(await accessTokenFor(s.id, s.linkKey, "wrong", s.kdfSalt))).not.toBe(s.accessHash);
    expect(await sha256Hex(await accessTokenFor(s.id, s.linkKey, "open sesame", s.kdfSalt))).toBe(s.accessHash);
    await expect(openSecret({ id: s.id, linkKey: s.linkKey, password: "wrong", kdfSalt: s.kdfSalt, ciphertext: s.ciphertext, iv: s.iv })).rejects.toBeTruthy();
    const opened = await openSecret({ id: s.id, linkKey: s.linkKey, password: "open sesame", kdfSalt: s.kdfSalt, ciphertext: s.ciphertext, iv: s.iv });
    expect(opened.message).toBe(content.message);
  }, 30_000);
});
