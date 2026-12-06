// Pure rules for the on-page demonstration. Nothing here talks to a server:
// the demo is a simulation and its sample text never leaves the page.

export type DemoPhase =
  | "IDLE"
  | "ENCRYPTING"
  | "LINK_GENERATED"
  | "RECIPIENT_READY"
  | "REVEALED"
  | "DESTROYING"
  | "DESTROYED";

export type DemoEvent =
  | "GENERATE"
  | "ENCRYPTED"
  | "OPEN_LINK"
  | "REVEAL"
  | "CLOSE"
  | "FRAGMENTS_DONE"
  | "RESET";

const TRANSITIONS: Record<DemoPhase, Partial<Record<DemoEvent, DemoPhase>>> = {
  IDLE: { GENERATE: "ENCRYPTING" },
  ENCRYPTING: { ENCRYPTED: "LINK_GENERATED" },
  LINK_GENERATED: { OPEN_LINK: "RECIPIENT_READY" },
  RECIPIENT_READY: { REVEAL: "REVEALED" },
  REVEALED: { CLOSE: "DESTROYING" },
  DESTROYING: { FRAGMENTS_DONE: "DESTROYED" },
  DESTROYED: {},
};

/** One read only: once a link is revealed, nothing but RESET leads back to a readable state. */
export function nextPhase(phase: DemoPhase, event: DemoEvent): DemoPhase {
  if (event === "RESET") return "IDLE";
  return TRANSITIONS[phase][event] ?? phase;
}

export const isLinkConsumed = (phase: DemoPhase) =>
  phase === "REVEALED" || phase === "DESTROYING" || phase === "DESTROYED";

export const ENCRYPT_MS = 2400;
export const DESTROY_MS = 2800;
export const DEFAULT_MESSAGE = "This message is for your eyes only.";
export const EXPIRY_OPTIONS = ["5 minutes", "1 hour", "24 hours"] as const;
export type Expiry = (typeof EXPIRY_OPTIONS)[number];
