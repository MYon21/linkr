import { z } from "zod";
import { safeEqual } from "../lib/secret-crypto";
import { MAX_TTL_SECONDS, MIN_TTL_SECONDS, type SecretStore } from "./memory-store";

const idPattern = /^[A-Za-z0-9_-]{22}$/;
const noncePattern = /^[A-Za-z0-9_-]{16}$/;
const hashPattern = /^[a-f0-9]{64}$/;
const blobPattern = /^[A-Za-z0-9_-]{16,20000}$/;

const createSchema = z
  .object({
    id: z.string().regex(idPattern),
    ciphertext: z.string().regex(blobPattern),
    nonce: z.string().regex(noncePattern),
    expiresInSeconds: z.number().int().min(MIN_TTL_SECONDS).max(MAX_TTL_SECONDS),
    revokeHash: z.string().regex(hashPattern),
    passwordSalt: z
      .string()
      .regex(/^[A-Za-z0-9_-]{22}$/)
      .nullable(),
    passwordVerifier: z
      .string()
      .regex(/^[A-Za-z0-9_-]{43}$/)
      .nullable(),
    kdfIterations: z.number().int().min(100_000).max(1_000_000).nullable(),
    viewSeconds: z.number().int().min(0).max(3_600).nullable(),
  })
  .refine((value) => {
    const enabled = Boolean(value.passwordSalt && value.passwordVerifier && value.kdfIterations);
    const disabled = !value.passwordSalt && !value.passwordVerifier && !value.kdfIterations;
    return enabled || disabled;
  });

const revealSchema = z.object({
  verifier: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .nullable()
    .optional(),
});

const revokeSchema = z.object({
  tokenHash: z.string().regex(hashPattern),
});

const buckets = new Map<string, { count: number; reset: number }>();

export function resetRateLimits() {
  buckets.clear();
}

function allow(key: string, limit: number, windowMs: number, now: number): boolean {
  const current = buckets.get(key);
  if (!current || now >= current.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      pragma: "no-cache",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

function authorized(request: Request, intent: string): Response | null {
  if (!safeEqual(request.headers.get("x-linkr-intent") ?? "", intent))
    return json({ error: "rejected" }, 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const host = request.headers.get("host");
      if (!host || new URL(origin).host !== host) return json({ error: "rejected" }, 403);
    } catch {
      return json({ error: "rejected" }, 403);
    }
  }
  return null;
}

async function readBody(request: Request): Promise<unknown | Response> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > 48_000) return json({ error: "too-large" }, 413);
  const raw = await request.text();
  if (raw.length > 48_000) return json({ error: "too-large" }, 413);
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return json({ error: "invalid" }, 400);
  }
}

export async function handleCreate(
  store: SecretStore,
  request: Request,
  now = Date.now(),
): Promise<Response> {
  const denied = authorized(request, "create");
  if (denied) return denied;
  if (!allow(`create:${clientKey(request)}`, 30, 10 * 60_000, now))
    return json({ error: "limited" }, 429);
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const created = store.create({
    id: parsed.data.id,
    ciphertext: parsed.data.ciphertext,
    nonce: parsed.data.nonce,
    expiresAt: now + parsed.data.expiresInSeconds * 1000,
    revokeHash: parsed.data.revokeHash,
    passwordSalt: parsed.data.passwordSalt,
    passwordVerifier: parsed.data.passwordVerifier,
    kdfIterations: parsed.data.kdfIterations,
    viewSeconds: parsed.data.viewSeconds,
  });
  if (created === "exists") return json({ error: "invalid" }, 409);
  return json({ id: parsed.data.id, expiresAt: now + parsed.data.expiresInSeconds * 1000 }, 201);
}

export async function handleStatus(
  store: SecretStore,
  id: string,
  now = Date.now(),
): Promise<Response> {
  if (!idPattern.test(id)) return json({ state: "missing" }, 404);
  store.cleanup(now);
  const status = store.status(id, now);
  return json(status, status.state === "missing" ? 404 : 200);
}

export async function handleReveal(
  store: SecretStore,
  id: string,
  request: Request,
  now = Date.now(),
): Promise<Response> {
  const denied = authorized(request, "reveal");
  if (denied) return denied;
  if (!idPattern.test(id)) return json({ state: "missing" }, 404);
  if (!allow(`reveal:${clientKey(request)}`, 60, 60_000, now))
    return json({ error: "limited" }, 429);
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = revealSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const result = store.reveal(id, parsed.data.verifier ?? null, now);
  if (!result.ok) {
    const status =
      result.state === "password"
        ? 401
        : result.state === "locked"
          ? 429
          : result.state === "missing"
            ? 404
            : 410;
    return json({ state: result.state }, status);
  }
  return json({
    ciphertext: result.ciphertext,
    nonce: result.nonce,
    viewSeconds: result.viewSeconds,
  });
}

export async function handleRevoke(
  store: SecretStore,
  id: string,
  request: Request,
  now = Date.now(),
): Promise<Response> {
  const denied = authorized(request, "revoke");
  if (denied) return denied;
  if (!idPattern.test(id)) return json({ state: "missing" }, 404);
  if (!allow(`revoke:${clientKey(request)}`, 20, 10 * 60_000, now))
    return json({ error: "limited" }, 429);
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const result = store.revoke(id, parsed.data.tokenHash, now);
  if (!result.ok) {
    const status = result.state === "rejected" ? 403 : result.state === "missing" ? 404 : 409;
    return json({ state: result.state }, status);
  }
  return json({ state: "revoked" });
}
