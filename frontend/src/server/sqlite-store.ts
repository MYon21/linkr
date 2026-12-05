import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { safeEqual } from "../lib/secret-crypto";
import {
  LOCK_MS,
  MAX_ATTEMPTS,
  TOMBSTONE_MS,
  type CreateSecret,
  type RevealResult,
  type RevokeResult,
  type SecretStatus,
  type SecretStore,
} from "./memory-store";

type Row = {
  id: string;
  ciphertext: string | null;
  nonce: string;
  expires_at: number;
  revoke_hash: string;
  password_verifier: string | null;
  password_salt: string | null;
  kdf_iterations: number | null;
  view_seconds: number | null;
  attempts: number;
  attempt_reset: number;
  consumed_at: number | null;
  revoked_at: number | null;
};

export function createSqliteStore(filename = defaultFile()): SecretStore {
  if (filename !== ":memory:") mkdirSync(join(filename, ".."), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA busy_timeout = 3000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      ciphertext TEXT,
      nonce TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoke_hash TEXT NOT NULL,
      password_salt TEXT,
      password_verifier TEXT,
      kdf_iterations INTEGER,
      view_seconds INTEGER,
      attempts INTEGER NOT NULL DEFAULT 0,
      attempt_reset INTEGER NOT NULL DEFAULT 0,
      consumed_at INTEGER,
      revoked_at INTEGER
    )
  `);
  const insert = db.prepare(
    `INSERT INTO messages (
      id, ciphertext, nonce, created_at, expires_at, revoke_hash, password_salt,
      password_verifier, kdf_iterations, view_seconds
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const select = db.prepare(
    `SELECT id, ciphertext, nonce, expires_at, revoke_hash, password_salt, password_verifier,
      kdf_iterations, view_seconds, attempts, attempt_reset, consumed_at, revoked_at
     FROM messages WHERE id = ?`,
  );
  const consume = db.prepare(
    `UPDATE messages
     SET ciphertext = NULL, password_verifier = NULL, consumed_at = ?
     WHERE id = ? AND ciphertext IS NOT NULL AND consumed_at IS NULL AND revoked_at IS NULL`,
  );
  const failPassword = db.prepare(
    `UPDATE messages SET attempts = ?, attempt_reset = ? WHERE id = ?`,
  );
  const wipe = db.prepare(
    `UPDATE messages SET ciphertext = NULL, password_verifier = NULL WHERE id = ?`,
  );
  const markRevoked = db.prepare(
    `UPDATE messages SET ciphertext = NULL, password_verifier = NULL, revoked_at = ? WHERE id = ? AND consumed_at IS NULL AND revoked_at IS NULL`,
  );
  const dropOld = db.prepare(
    `DELETE FROM messages WHERE expires_at <= ? OR consumed_at <= ? OR revoked_at <= ?`,
  );

  const transaction = <T>(fn: () => T): T => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn();
      db.exec("COMMIT");
      return value;
    } catch (error) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // The transaction may already be closed.
      }
      throw error;
    }
  };

  const read = (id: string) => select.get(id) as Row | undefined;

  return {
    create(input: CreateSecret) {
      try {
        insert.run(
          input.id,
          input.ciphertext,
          input.nonce,
          Date.now(),
          input.expiresAt,
          input.revokeHash,
          input.passwordSalt,
          input.passwordVerifier,
          input.kdfIterations,
          input.viewSeconds,
        );
        return "created";
      } catch (error) {
        if (error instanceof Error && /UNIQUE/i.test(error.message)) return "exists";
        throw error;
      }
    },
    status(id, now): SecretStatus {
      return transaction(() => {
        const row = read(id);
        if (!row) return { state: "missing" };
        if (row.revoked_at) return { state: "revoked" };
        if (row.consumed_at) return { state: "consumed" };
        if (row.expires_at <= now || !row.ciphertext) {
          wipe.run(id);
          return { state: "expired" };
        }
        return {
          state: "available",
          passwordRequired: Boolean(row.password_verifier),
          expiresAt: row.expires_at,
          viewSeconds: row.view_seconds,
          passwordSalt: row.password_salt,
          kdfIterations: row.kdf_iterations,
        };
      });
    },
    reveal(id, verifier, now): RevealResult {
      return transaction(() => {
        const row = read(id);
        if (!row) return { ok: false, state: "missing" };
        if (row.revoked_at) return { ok: false, state: "revoked" };
        if (row.consumed_at) return { ok: false, state: "consumed" };
        if (row.expires_at <= now || !row.ciphertext) {
          wipe.run(id);
          return { ok: false, state: "expired" };
        }
        if (row.password_verifier) {
          const attempts = row.attempt_reset > now ? row.attempts : 0;
          if (attempts >= MAX_ATTEMPTS && row.attempt_reset > now)
            return { ok: false, state: "locked" };
          if (!verifier || !safeEqual(verifier, row.password_verifier)) {
            const next = attempts + 1;
            failPassword.run(next, now + LOCK_MS, id);
            return { ok: false, state: next >= MAX_ATTEMPTS ? "locked" : "password" };
          }
        }
        const ciphertext = row.ciphertext;
        const changed = consume.run(now, id);
        if (changed.changes !== 1) return { ok: false, state: "consumed" };
        return { ok: true, ciphertext, nonce: row.nonce, viewSeconds: row.view_seconds };
      });
    },
    revoke(id, revokeHash, now): RevokeResult {
      return transaction(() => {
        const row = read(id);
        if (!row) return { ok: false, state: "missing" };
        if (row.revoked_at) return { ok: false, state: "revoked" };
        if (row.consumed_at) return { ok: false, state: "consumed" };
        if (row.expires_at <= now) {
          wipe.run(id);
          return { ok: false, state: "expired" };
        }
        if (!safeEqual(revokeHash, row.revoke_hash)) return { ok: false, state: "rejected" };
        const changed = markRevoked.run(now, id);
        if (changed.changes !== 1) return { ok: false, state: "consumed" };
        return { ok: true, state: "revoked" };
      });
    },
    cleanup(now) {
      const cutoff = now - TOMBSTONE_MS;
      dropOld.run(cutoff, cutoff, cutoff);
    },
    hasPayload(id) {
      const row = read(id);
      return Boolean(row?.ciphertext);
    },
  };
}

function defaultFile(): string {
  const root = process.env["LINKR_DATA_DIR"] || join(process.cwd(), ".data");
  return join(root, "linkr.sqlite");
}
