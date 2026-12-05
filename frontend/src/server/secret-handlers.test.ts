import { sealMessage } from "../lib/secret-crypto";
import { handleCreate, handleReveal, handleRevoke, handleStatus, resetRateLimits } from "./secret-handlers";
import { createMemoryStore } from "./memory-store";

function request(intent: string, body: unknown, ip = "203.0.113.10") {
  return new Request("http://localhost/api/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-linkr-intent": intent,
      origin: "http://localhost",
      host: "localhost",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("secret handlers", () => {
  beforeEach(() => resetRateLimits());

  it("does not consume a message on status, and logs neither plaintext nor the key", async () => {
    const store = createMemoryStore();
    const sealed = await sealMessage("<script>alert(1)</script>");
    const logs: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...args) => {
      logs.push(args.map(String).join(" "));
    });
    const created = await handleCreate(
      store,
      request("create", {
        id: sealed.id,
        ciphertext: sealed.ciphertext,
        nonce: sealed.nonce,
        expiresInSeconds: 3600,
        revokeHash: sealed.revokeHash,
        passwordSalt: null,
        passwordVerifier: null,
        kdfIterations: null,
        viewSeconds: null,
      }),
    );
    expect(created.status).toBe(201);
    const status = await handleStatus(store, sealed.id);
    expect(status.headers.get("cache-control")).toBe("no-store");
    const body = await status.json();
    expect(body.state).toBe("available");
    expect(JSON.stringify(body)).not.toContain(sealed.ciphertext);
    expect(store.hasPayload(sealed.id)).toBe(true);

    const revealed = await handleReveal(store, sealed.id, request("reveal", { verifier: null }));
    const payload = await revealed.json();
    expect(payload.ciphertext).toBe(sealed.ciphertext);
    const again = await handleReveal(store, sealed.id, request("reveal", { verifier: null }));
    expect(again.status).toBe(410);
    expect(logs.join("\n")).not.toContain("<script>alert(1)</script>");
    expect(logs.join("\n")).not.toContain(sealed.key);
    spy.mockRestore();
  });

  it("rejects a cross-site reveal and an oversized body", async () => {
    const store = createMemoryStore();
    const cross = new Request("http://localhost/api/messages/id", {
      method: "POST",
      headers: { "content-type": "application/json", "x-linkr-intent": "reveal", origin: "https://evil.test", host: "localhost" },
      body: "{}",
    });
    expect((await handleReveal(store, "aaaaaaaaaaaaaaaaaaaaaa", cross)).status).toBe(403);
    const huge = new Request("http://localhost/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-linkr-intent": "create", "content-length": "49000" },
      body: "{}",
    });
    expect((await handleCreate(store, huge)).status).toBe(413);
  });

  it("rate limits creation", async () => {
    const store = createMemoryStore();
    let limited = 0;
    for (let index = 0; index < 31; index += 1) {
      const response = await handleCreate(store, request("create", { id: "nope" }, "198.51.100.8"));
      if (response.status === 429) limited += 1;
    }
    expect(limited).toBeGreaterThan(0);
  });

  it("revokes only with the hash", async () => {
    const store = createMemoryStore();
    const sealed = await sealMessage("cancel");
    await handleCreate(
      store,
      request("create", {
        id: sealed.id,
        ciphertext: sealed.ciphertext,
        nonce: sealed.nonce,
        expiresInSeconds: 3600,
        revokeHash: sealed.revokeHash,
        passwordSalt: null,
        passwordVerifier: null,
        kdfIterations: null,
        viewSeconds: 30,
      }),
    );
    const denied = await handleRevoke(store, sealed.id, request("revoke", { tokenHash: "a".repeat(64) }));
    expect(denied.status).toBe(403);
    expect(store.hasPayload(sealed.id)).toBe(true);
    const ok = await handleRevoke(store, sealed.id, request("revoke", { tokenHash: sealed.revokeHash }));
    expect(ok.status).toBe(200);
    expect((await handleReveal(store, sealed.id, request("reveal", {}))).status).toBe(410);
  });
});
