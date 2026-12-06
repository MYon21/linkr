import type { DemoPhase } from "../demoMachine";

export const PALETTE = {
  lime: "#B8FF00",
  limeNeon: "#A6FF00",
  uv: "#8B3DFF",
  uvNeon: "#B14CFF",
  atmo: "#168CFF",
  cyan: "#37DDF5",
  red: "#FF435F",
  white: "#F7F8FB",
} as const;

/**
 * Per-frame state shared by the 3D scene and the fragment overlay. It lives
 * outside React so animation never causes re-renders.
 */
export const sceneBus = {
  phase: "IDLE" as DemoPhase,
  phaseAt: 0,
  pointerX: 0,
  pointerY: 0,
  /** Orbit revolutions per second. */
  speed: 0.07,
  /** Platform and ring brightness multiplier. */
  glow: 1,
  /** 0..1 red pulse while the message is being destroyed. */
  red: 0,
  /** 0..1 purple ambience once the message is gone. */
  purple: 0,
  /** Earth's projected centre and radius in stage pixels. */
  earth: { x: 0, y: 0, r: 0 },
};

export const PHASE_TARGETS: Record<DemoPhase, { speed: number; glow: number; purple: number }> = {
  IDLE: { speed: 0.07, glow: 1, purple: 0 },
  ENCRYPTING: { speed: 0.55, glow: 2.2, purple: 0 },
  LINK_GENERATED: { speed: 0.1, glow: 1.5, purple: 0 },
  RECIPIENT_READY: { speed: 0.09, glow: 1.2, purple: 0 },
  REVEALED: { speed: 0.12, glow: 1.5, purple: 0 },
  DESTROYING: { speed: 0.8, glow: 1.9, purple: 0.4 },
  DESTROYED: { speed: 0.045, glow: 0.75, purple: 1 },
};
