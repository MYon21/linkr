import { safeEqual } from "../lib/secret-crypto";

export const MAX_ATTEMPTS = 8;
export const LOCK_MS = 15 * 60 * 1000;
export const TOMBSTONE_MS = 24 * 60 * 60 * 1000;
export const MIN_TTL_SECONDS = 60;
export const MAX_TTL_SECONDS = 7 * 24 * 60 * 60;

export type SecretStatus =
  | { state: "missing" }
  | {
      state: "available";
      passwordRequired: boolean;
      expiresAt: number;
      viewSeconds: number | null;
      passwordSalt: string | null;
      kdfIterations: number | null;
    }
  | { state: "consumed" }
  | { state: "expired" }
  | { state: "revoked" };

export type RevealResult =
  | { ok: true; ciphertext: string; nonce: string; viewSeconds: number | null }
  | { ok: false; state: "missing" | "consumed" | "expired" | "revoked" | "password" | "locked" };

export type RevokeResult =
  | { ok: true; state: "revoked" }
  | { ok: false; state: "missing" | "consumed" | "expired" | "revoked" | "rejected" };

export type CreateSecret = {
  id: string;
  ciphertext: string;
  nonce: string;
  expiresAt: number;
  revokeHash: string;
  passwordSalt: string | null;
  passwordVerifier: string | null;
  kdfIterations: number | null;
  viewSeconds: number | null;
};

export type SecretStore = {
  create(input: CreateSecret): "created" | "exists";
  status(id: string, now: number): SecretStatus;
  reveal(id: string, verifier: string | null, now: number): RevealResult;
  revoke(id: string, revokeHash: string, now: number): RevokeResult;
  cleanup(now: number): void;
  /** Test-only: whether ciphertext is still stored. */
  hasPayload(id: string): boolean;
};

export type StoredSecret = CreateSecret & {
  attempts: number;
  attemptReset: number;
  consumedAt: number | null;
  revokedAt: number | null;
};

export function createMemoryStore(): SecretStore {
  const rows = new Map<string, StoredSecret>();

  const wipe = (row: StoredSecret) => {
    row.ciphertext = "";
    row.passwordVerifier = null;
  };

  return {
    create(input) {
      if (rows.has(input.id)) return "exists";
      rows.set(input.id, {
        ...input,
        attempts: 0,
        attemptReset: 0,
        consumedAt: null,
        revokedAt: null,
      });
      return "created";
    },
    status(id, now) {
      const row = rows.get(id);
      if (!row) return { state: "missing" };
      if (row.revokedAt) return { state: "revoked" };
      if (row.consumedAt) return { state: "consumed" };
      if (row.expiresAt <= now) {
        wipe(row);
        return { state: "expired" };
      }
      if (!row.ciphertext) return { state: "expired" };
      return {
        state: "available",
        passwordRequired: Boolean(row.passwordVerifier),
        expiresAt: row.expiresAt,
        viewSeconds: row.viewSeconds,
        passwordSalt: row.passwordSalt,
        kdfIterations: row.kdfIterations,
      };
    },
    reveal(id, verifier, now) {
      const row = rows.get(id);
      if (!row) return { ok: false, state: "missing" };
      if (row.revokedAt) return { ok: false, state: "revoked" };
      if (row.consumedAt || !row.ciphertext)
        return { ok: false, state: row.consumedAt ? "consumed" : "expired" };
      if (row.expiresAt <= now) {
        wipe(row);
        return { ok: false, state: "expired" };
      }
      if (row.passwordVerifier) {
        if (row.attempts >= MAX_ATTEMPTS && row.attemptReset > now)
          return { ok: false, state: "locked" };
        if (row.attemptReset <= now) row.attempts = 0;
        if (!verifier || !safeEqual(verifier, row.passwordVerifier)) {
          row.attempts += 1;
          if (row.attemptReset <= now) row.attemptReset = now + LOCK_MS;
          if (row.attempts >= MAX_ATTEMPTS) row.attemptReset = now + LOCK_MS;
          return { ok: false, state: row.attempts >= MAX_ATTEMPTS ? "locked" : "password" };
        }
      }
      const ciphertext = row.ciphertext;
      const nonce = row.nonce;
      const viewSeconds = row.viewSeconds;
      row.ciphertext = "";
      row.passwordVerifier = null;
      row.consumedAt = now;
      return { ok: true, ciphertext, nonce, viewSeconds };
    },
    revoke(id, revokeHash, now) {
      const row = rows.get(id);
      if (!row) return { ok: false, state: "missing" };
      if (row.revokedAt) return { ok: false, state: "revoked" };
      if (row.consumedAt) return { ok: false, state: "consumed" };
      if (row.expiresAt <= now) {
        wipe(row);
        return { ok: false, state: "expired" };
      }
      if (revokeHash !== row.revokeHash) return { ok: false, state: "rejected" };
      wipe(row);
      row.revokedAt = now;
      return { ok: true, state: "revoked" };
    },
    cleanup(now) {
      for (const [id, row] of rows) {
        const dead =
          row.expiresAt + TOMBSTONE_MS <= now ||
          ((row.consumedAt ?? row.revokedAt ?? 0) > 0 &&
            (row.consumedAt ?? row.revokedAt ?? 0) + TOMBSTONE_MS <= now);
        if (dead) rows.delete(id);
        else if (row.expiresAt <= now) wipe(row);
      }
    },
    hasPayload(id) {
      return Boolean(rows.get(id)?.ciphertext);
    },
  };
}
