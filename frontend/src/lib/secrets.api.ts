// Browser calls to the FastAPI secret service. Payloads are already encrypted.
// On Vercel these stay same-origin (`/api/v1/...`) and the public rewrite sends
// them to the backend service. Do not point this at a build-time host: service
// bindings are not available in the browser bundle.
//
// The server process can forget a secret, so this browser also keeps the
// encrypted payload in localStorage and uses it when the API does not have it.

import { sha256Hex } from "../../frontend/linkr/secret/crypto";
import { peekSealed, revealSealed, revokeSealed, saveSealed, sealedOnServer } from "./local-secrets";

const base = String(import.meta.env["VITE_LINKR_API"] ?? "").replace(/\/$/, "");

type CreateInput = {
  id: string;
  ciphertext: string;
  iv: string;
  kdfSalt: string | null;
  accessHash: string;
  revokeHash: string | null;
  viewSeconds: number;
  ttlSeconds: number;
};

export type CreateResult = { ok: true; expiresAt: string; persistence: "server" | "browser" } | { ok: false; reason: "busy" | "failed" };
export type PeekResult =
  | { status: "available"; kdfSalt: string | null; viewSeconds: number; expiresAt: string }
  | { status: "unavailable" | "busy" };
export type RevealResult =
  | { status: "ok"; ciphertext: string; iv: string; viewSeconds: number }
  | { status: "denied" | "unavailable" | "busy" };
export type RevokeResult = { ok: boolean };

async function post(path: string, intent: string, body: unknown): Promise<Response> {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-linkr-intent": intent },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

export async function createSecret(input: CreateInput): Promise<CreateResult> {
  const remember = (expiresAt: string, serverAck: boolean) => {
    const expires = Date.parse(expiresAt);
    if (!Number.isFinite(expires)) return;
    saveSealed(input.id, {
      ciphertext: input.ciphertext,
      iv: input.iv,
      kdfSalt: input.kdfSalt,
      accessHash: input.accessHash,
      revokeHash: input.revokeHash,
      viewSeconds: input.viewSeconds,
      expiresAt: expires,
      serverAck,
    });
  };
  try {
    const res = await post("/api/v1/secrets", "create", input);
    if (res.status === 429) return { ok: false, reason: "busy" };
    if (!res.ok) {
      const expiresAt = new Date(Date.now() + input.ttlSeconds * 1000).toISOString();
      remember(expiresAt, false);
      return { ok: true, expiresAt, persistence: "browser" };
    }
    const body = (await res.json()) as { ok: boolean; expiresAt?: string };
    if (!body.ok || !body.expiresAt) return { ok: false, reason: "failed" };
    remember(body.expiresAt, true);
    return { ok: true, expiresAt: body.expiresAt, persistence: "server" };
  } catch {
    const expiresAt = new Date(Date.now() + input.ttlSeconds * 1000).toISOString();
    remember(expiresAt, false);
    return { ok: true, expiresAt, persistence: "browser" };
  }
}

export async function peekSecret(input: { id: string }): Promise<PeekResult> {
  try {
    const res = await post("/api/v1/secrets/peek", "peek", input);
    if (res.status === 429) return { status: "busy" };
    if (res.ok) {
      const body = (await res.json()) as PeekResult;
      if (body.status === "available") return body;
      if (body.status === "unavailable" && sealedOnServer(input.id)) return body;
    }
  } catch {
    // The API is unreachable. This browser may still have the encrypted copy.
  }
  const local = peekSealed(input.id);
  return local ? { status: "available", ...local } : { status: "unavailable" };
}

export async function revealSecret(input: { id: string; accessToken: string }): Promise<RevealResult> {
  try {
    const res = await post("/api/v1/secrets/reveal", "reveal", input);
    if (res.status === 429) return { status: "busy" };
    if (res.ok) {
      const body = (await res.json()) as RevealResult;
      if (body.status === "ok" || body.status === "denied") {
        if (body.status === "ok") revealSealed(input.id, await sha256Hex(input.accessToken));
        return body;
      }
      if (body.status === "unavailable" && sealedOnServer(input.id)) return body;
    }
  } catch {
    // Fall through to the copy stored in this browser.
  }
  return revealSealed(input.id, await sha256Hex(input.accessToken));
}

export async function revokeSecret(input: { id: string; revokeToken: string }): Promise<RevokeResult> {
  const local = revokeSealed(input.id, await sha256Hex(input.revokeToken));
  try {
    const res = await post("/api/v1/secrets/revoke", "revoke", input);
    if (!res.ok) return { ok: local };
    const body = (await res.json()) as RevokeResult;
    return { ok: body.ok || local };
  } catch {
    return { ok: local };
  }
}
