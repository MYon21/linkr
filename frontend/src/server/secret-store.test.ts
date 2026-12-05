import { sealMessage, sha256Hex, verifierForLink } from "../lib/secret-crypto";
import { createMemoryStore, type SecretStore } from "./memory-store";
import { createSqliteStore } from "./sqlite-store";

async function exercise(store: SecretStore) {
  const sealed = await sealMessage("only once");
  expect(
    store.create({
      id: sealed.id,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
      expiresAt: Date.now() + 60_000,
      revokeHash: sealed.revokeHash,
      passwordSalt: null,
      passwordVerifier: null,
      kdfIterations: null,
      viewSeconds: null,
    }),
  ).toBe("created");

  const reads = await Promise.all(Array.from({ length: 40 }, () => Promise.resolve(store.reveal(sealed.id, null, Date.now()))));
  const wins = reads.filter((result) => result.ok);
  expect(wins).toHaveLength(1);
  expect(store.hasPayload(sealed.id)).toBe(false);
  expect(store.reveal(sealed.id, null, Date.now())).toMatchObject({ ok: false, state: "consumed" });
  if (wins[0]?.ok) {
    expect(wins[0].ciphertext).toBe(sealed.ciphertext);
  }
}

describe("single-use stores", () => {
  it("lets one memory reader win", async () => {
    await exercise(createMemoryStore());
  });

  it("lets one sqlite transaction win", async () => {
    await exercise(createSqliteStore(":memory:"));
  });

  it("does not consume a message when the password is wrong", async () => {
    const store = createMemoryStore();
    const sealed = await sealMessage("hidden", "correct-horse");
    store.create({
      id: sealed.id,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
      expiresAt: Date.now() + 60_000,
      revokeHash: sealed.revokeHash,
      passwordSalt: sealed.passwordSalt,
      passwordVerifier: sealed.passwordVerifier,
      kdfIterations: sealed.kdfIterations,
      viewSeconds: null,
    });
    const wrong = await verifierForLink(sealed.key, sealed.id, "wrong-horse", sealed.passwordSalt!, sealed.kdfIterations!);
    expect(store.reveal(sealed.id, wrong, Date.now())).toMatchObject({ ok: false, state: "password" });
    expect(store.hasPayload(sealed.id)).toBe(true);
    expect(store.status(sealed.id, Date.now()).state).toBe("available");
  }, 20_000);

  it("blocks expired and revoked messages", async () => {
    const store = createSqliteStore(":memory:");
    const expired = await sealMessage("old");
    store.create({
      id: expired.id,
      ciphertext: expired.ciphertext,
      nonce: expired.nonce,
      expiresAt: Date.now() - 1,
      revokeHash: expired.revokeHash,
      passwordSalt: null,
      passwordVerifier: null,
      kdfIterations: null,
      viewSeconds: null,
    });
    expect(store.reveal(expired.id, null, Date.now())).toMatchObject({ ok: false, state: "expired" });
    expect(store.hasPayload(expired.id)).toBe(false);

    const live = await sealMessage("cancel me");
    store.create({
      id: live.id,
      ciphertext: live.ciphertext,
      nonce: live.nonce,
      expiresAt: Date.now() + 60_000,
      revokeHash: live.revokeHash,
      passwordSalt: null,
      passwordVerifier: null,
      kdfIterations: null,
      viewSeconds: null,
    });
    expect(store.revoke(live.id, await sha256Hex("nope"), Date.now())).toMatchObject({ ok: false, state: "rejected" });
    expect(store.revoke(live.id, live.revokeHash, Date.now())).toMatchObject({ ok: true, state: "revoked" });
    expect(store.reveal(live.id, null, Date.now())).toMatchObject({ ok: false, state: "revoked" });
    expect(store.hasPayload(live.id)).toBe(false);
  });
});
