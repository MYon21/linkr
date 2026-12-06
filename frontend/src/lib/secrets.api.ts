// Browser calls to the FastAPI secret service. Payloads are already encrypted.
// On Vercel these stay same-origin (`/api/v1/...`) and the public rewrite sends
// them to the backend service. Do not point this at a build-time host: service
// bindings are not available in the browser bundle.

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

export type CreateResult = { ok: true; expiresAt: string } | { ok: false; reason: "busy" | "failed" };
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
  const res = await post("/api/v1/secrets", "create", input);
  if (res.status === 429) return { ok: false, reason: "busy" };
  if (!res.ok) return { ok: false, reason: "failed" };
  return (await res.json()) as CreateResult;
}

export async function peekSecret(input: { id: string }): Promise<PeekResult> {
  const res = await post("/api/v1/secrets/peek", "peek", input);
  if (res.status === 429) return { status: "busy" };
  if (!res.ok) return { status: "unavailable" };
  return (await res.json()) as PeekResult;
}

export async function revealSecret(input: { id: string; accessToken: string }): Promise<RevealResult> {
  const res = await post("/api/v1/secrets/reveal", "reveal", input);
  if (res.status === 429) return { status: "busy" };
  if (!res.ok) return { status: "unavailable" };
  return (await res.json()) as RevealResult;
}

export async function revokeSecret(input: { id: string; revokeToken: string }): Promise<RevokeResult> {
  const res = await post("/api/v1/secrets/revoke", "revoke", input);
  if (!res.ok) return { ok: false };
  return (await res.json()) as RevokeResult;
}
