import { useEffect, useRef } from "react";

export type Origin = { x: number; y: number; width: number; height: number };

const COLORS = ["#B8FF00", "#B8FF00", "#8B3DFF", "#B14CFF", "#37DDF5", "#37DDF5", "#FF435F"];
const GLYPHS = "01ΞΔλΣ#$%&@<>/{}*+=";
const DURATION = 2600;

type Fragment = { x: number; y: number; vx: number; vy: number; z: number; vz: number; size: number; rot: number; spin: number; color: string; kind: 0 | 1 | 2; glyph: string; delay: number };

/**
 * Decorative only: random shapes and symbols fly out from where the message panel stood.
 * It is never given the message, so no private text can linger in the animation.
 */
export function DigitalDisintegration({ origin, onDone }: { origin: Origin; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) { done.current(); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = window.innerWidth * dpr;
    el.height = window.innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const cx = origin.x + origin.width / 2;
    const cy = origin.y + origin.height / 2;
    const count = Math.round(Math.min(280, Math.max(110, (origin.width * origin.height) / 900)));
    const pick = <T,>(list: readonly T[], fallback: T): T => list[Math.floor(Math.random() * list.length)] ?? fallback;
    const fragments: Fragment[] = Array.from({ length: count }, () => {
      const x = origin.x + Math.random() * origin.width;
      const y = origin.y + Math.random() * origin.height;
      const angle = Math.atan2(y - cy, x - cx) + (Math.random() - 0.5) * 0.9;
      const speed = 90 + Math.random() * 380;
      return {
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
        z: 0, vz: (Math.random() - 0.35) * 1.6,
        size: 3 + Math.random() * 9, rot: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 9,
        color: pick(COLORS, "#B8FF00"), kind: pick([0, 0, 1, 2] as const, 0), glyph: pick(GLYPHS.split(""), "0"),
        delay: Math.random() * 0.22,
      };
    });
    el.dataset["fragments"] = String(count);

    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) / DURATION;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (t >= 1) { done.current(); return; }
      // Brief red wash as the message breaks apart.
      const flash = Math.max(0, 1 - Math.abs(t - 0.12) / 0.12);
      if (flash > 0) {
        ctx.fillStyle = `rgba(255, 67, 95, ${0.16 * flash})`;
        ctx.fillRect(origin.x - 30, origin.y - 30, origin.width + 60, origin.height + 60);
      }
      for (const f of fragments) {
        const local = (t - f.delay) / (1 - f.delay);
        if (local <= 0) continue;
        const secs = local * (DURATION / 1000);
        const depth = Math.max(0.2, 1 + f.vz * local);
        const size = f.size * depth * (1 - local * local);
        if (size <= 0.2) continue;
        ctx.save();
        ctx.translate(f.x + f.vx * secs * (1 - local * 0.35), f.y + f.vy * secs * (1 - local * 0.35) + 60 * secs * secs);
        ctx.rotate(f.rot + f.spin * secs);
        ctx.globalAlpha = Math.min(1, (1 - local) * 1.6);
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 10;
        if (f.kind === 0) ctx.fillRect(-size / 2, -size / 2, size, size);
        else if (f.kind === 1) {
          ctx.beginPath();
          ctx.moveTo(0, -size);
          ctx.lineTo(size * 0.7, size * 0.8);
          ctx.lineTo(-size * 0.5, size * 0.4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.font = `700 ${Math.max(6, size * 1.6)}px ui-monospace, monospace`;
          ctx.fillText(f.glyph, 0, 0);
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [origin]);

  return <canvas ref={canvas} className="ls-fragments" data-testid="disintegration" aria-hidden="true" />;
}
