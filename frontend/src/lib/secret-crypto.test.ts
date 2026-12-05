import { openMessage, sealMessage } from "./secret-crypto";

describe("secret crypto", () => {
  it("round-trips a message without a password", async () => {
    const sealed = await sealMessage("Meet me at the north gate.");
    const opened = await openMessage({
      key: sealed.key,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
      messageId: sealed.id,
    });
    expect(opened).toBe("Meet me at the north gate.");
  });

  it("rejects a different key", async () => {
    const sealed = await sealMessage("private");
    const other = await sealMessage("other");
    await expect(
      openMessage({ key: other.key, ciphertext: sealed.ciphertext, nonce: sealed.nonce, messageId: sealed.id }),
    ).rejects.toThrow();
  });

  it("binds a password into the key", async () => {
    const sealed = await sealMessage("password protected", "correct-horse");
    expect(sealed.passwordVerifier).toBeTruthy();
    await expect(
      openMessage({
        key: sealed.key,
        ciphertext: sealed.ciphertext,
        nonce: sealed.nonce,
        messageId: sealed.id,
        password: "wrong-horse",
        salt: sealed.passwordSalt,
        iterations: sealed.kdfIterations,
      }),
    ).rejects.toThrow();
    const opened = await openMessage({
      key: sealed.key,
      ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
      messageId: sealed.id,
      password: "correct-horse",
      salt: sealed.passwordSalt,
      iterations: sealed.kdfIterations,
    });
    expect(opened).toBe("password protected");
  }, 20_000);

  it("keeps markup as text", async () => {
    const payload = `<img src=x onerror="alert(1)">`;
    const sealed = await sealMessage(payload);
    expect(await openMessage({ key: sealed.key, ciphertext: sealed.ciphertext, nonce: sealed.nonce, messageId: sealed.id })).toBe(payload);
  });
});
