// Encrypted payloads kept in this browser. The link key, password, and
// plaintext are never written here. Chrome stores this in localStorage.

const KEY = "linkr.sealed.v1";
const FAILURE_LIMIT = 8;
const LOCK_MS = 15 * 60 * 1000;

export type SealedRecord = {
  ciphertext: string;
  iv: string;
  kdfSalt: string | null;
  accessHash: string;
  revokeHash: string | null;
  viewSeconds: number;
  expiresAt: number;
  failures: number;
  lockedUntil: number;
  serverAck: boolean;
};

type Box = Record<string, SealedRecord>;

function readBox(): Box {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Box;
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeBox(box: Box) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(box));
  } catch {
    // Private mode or a full disk: the server copy is the only one.
  }
}

function live(box: Box, now: number): Box {
  const next: Box = {};
  for (const [id, row] of Object.entries(box)) {
    if (row && typeof row.expiresAt === "number" && row.expiresAt > now && typeof row.ciphertext === "string") next[id] = row;
  }
  return next;
}

export function saveSealed(id: string, record: Omit<SealedRecord, "failures" | "lockedUntil">) {
  const now = Date.now();
  const box = live(readBox(), now);
  box[id] = { ...record, failures: 0, lockedUntil: 0 };
  writeBox(box);
}

export function sealedOnServer(id: string): boolean {
  return readBox()[id]?.serverAck === true;
}

export function peekSealed(id: string): { kdfSalt: string | null; viewSeconds: number; expiresAt: string } | null {
  const now = Date.now();
  const box = live(readBox(), now);
  writeBox(box);
  const row = box[id];
  if (!row) return null;
  return { kdfSalt: row.kdfSalt ?? null, viewSeconds: row.viewSeconds, expiresAt: new Date(row.expiresAt).toISOString() };
}

export function revealSealed(id: string, accessHash: string): { status: "ok"; ciphertext: string; iv: string; viewSeconds: number } | { status: "denied" } | { status: "unavailable" } {
  const now = Date.now();
  const box = live(readBox(), now);
  const row = box[id];
  if (!row) {
    writeBox(box);
    return { status: "unavailable" };
  }
  if (row.lockedUntil > now) return { status: "denied" };
  if (row.accessHash !== accessHash) {
    const failures = (row.failures || 0) + 1;
    row.failures = failures >= FAILURE_LIMIT ? 0 : failures;
    if (failures >= FAILURE_LIMIT) row.lockedUntil = now + LOCK_MS;
    box[id] = row;
    writeBox(box);
    return { status: "denied" };
  }
  delete box[id];
  writeBox(box);
  return { status: "ok", ciphertext: row.ciphertext, iv: row.iv, viewSeconds: row.viewSeconds };
}

export function revokeSealed(id: string, revokeHash: string): boolean {
  const now = Date.now();
  const box = live(readBox(), now);
  const row = box[id];
  if (!row?.revokeHash || row.revokeHash !== revokeHash) {
    writeBox(box);
    return false;
  }
  delete box[id];
  writeBox(box);
  return true;
}
