import * as THREE from "three";

let cached: THREE.CanvasTexture | null = null;

/** Soft radial falloff used for light spill, halos and contact shadows. Client only. */
export function glowTexture() {
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.42)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cached = new THREE.CanvasTexture(c);
  return cached;
}
