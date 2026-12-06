// Pure rules for real secret sharing. No React, no network: shared by the
// pages, the server functions and the tests.

export const MESSAGE_MAX = 5000;
export const LABEL_MAX = 60;
export const SUBJECT_MAX = 120;
export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 128;

/** How long an unread message stays available, in seconds. */
export const TTL_MIN = 5 * 60;
export const TTL_MAX = 7 * 24 * 3600;
export const TTL_DEFAULT = 24 * 3600;
export const TTL_OPTIONS = [
  { label: "5 minutes", seconds: 300 },
  { label: "15 minutes", seconds: 900 },
  { label: "30 minutes", seconds: 1800 },
  { label: "1 hour", seconds: 3600 },
  { label: "6 hours", seconds: 21600 },
  { label: "12 hours", seconds: 43200 },
  { label: "24 hours", seconds: 86400 },
  { label: "3 days", seconds: 259200 },
  { label: "7 days", seconds: 604800 },
] as const;

/** How long the reader may look at a revealed message, in seconds. */
export const VIEW_MIN = 5;
export const VIEW_MAX = 600;
export const VIEW_DEFAULT = 60;
export const VIEW_OPTIONS = [
  { label: "5 seconds", seconds: 5 },
  { label: "10 seconds", seconds: 10 },
  { label: "15 seconds", seconds: 15 },
  { label: "30 seconds", seconds: 30 },
  { label: "60 seconds", seconds: 60 },
  { label: "2 minutes", seconds: 120 },
  { label: "5 minutes", seconds: 300 },
  { label: "10 minutes", seconds: 600 },
] as const;

export const isValidTtl = (s: number) => Number.isInteger(s) && s >= TTL_MIN && s <= TTL_MAX;
export const isValidView = (s: number) => Number.isInteger(s) && s >= VIEW_MIN && s <= VIEW_MAX;

export type CountdownTone = "lime" | "cyan" | "orange" | "red";

/** Lime above half, cyan down to a quarter, orange down to a tenth, red for the final tenth. */
export function countdownTone(remainingMs: number, totalMs: number): CountdownTone {
  const f = totalMs <= 0 ? 0 : remainingMs / totalMs;
  if (f > 0.5) return "lime";
  if (f > 0.25) return "cyan";
  if (f > 0.1) return "orange";
  return "red";
}

/** Time left against an absolute deadline, so a sleeping tab cannot stretch it. */
export const remainingMs = (deadline: number, now: number) => Math.max(0, deadline - now);

export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function describeSeconds(seconds: number): string {
  const units: [number, string][] = [[86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]];
  for (const [size, name] of units) {
    if (seconds >= size && seconds % size === 0) {
      const n = seconds / size;
      return `${n} ${name}${n === 1 ? "" : "s"}`;
    }
  }
  return `${seconds} seconds`;
}

export const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
