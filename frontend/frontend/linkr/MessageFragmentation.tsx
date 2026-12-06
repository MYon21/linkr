import { useEffect, useRef } from "react";
import type { DemoPhase } from "./demoMachine";
import { sceneBus } from "./scene/sceneBus";

type Rgb = [number, number, number];
const LIME: Rgb = [184, 255, 0];
const UV: Rgb = [177, 76, 255];
const CYAN: Rgb = [55, 221, 245];
const RED: Rgb = [255, 67, 95];
const GLYPHS = "01010110ΞΔλΣ#$%&@<>/{}*+=";

type Fragment = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  px: number; py: number; life: number; max: number; size: number;
  kind: 0 | 1 | 2 | 3; color: Rgb; red: boolean; glyph: string; spin: number;
  orbit: boolean; angle: number; turn: number; cx: number; cy: number; rx: number; ry: number;
};

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/**
 * Fragments are born on the phone's screen, travel through the scene and dissolve.
 * They only ever draw random symbols: the sample text itself is never copied into the effect.
 */
export function MessageFragmentation({ phase, reduced }: { phase: DemoPhase; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parts = useRef<Fragment[]>([]);
  const loop = useRef(0);
  const emitUntil = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (phase === "IDLE" || phase === "DESTROYED" || reduced) {
      parts.current = [];
      emitUntil.current = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (phase !== "ENCRYPTING" && phase !== "DESTROYING") return;

    const hostRect = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(hostRect.width * dpr);
    canvas.height = Math.round(hostRect.height * dpr);
    const density = hostRect.width < 800 ? 0.5 : 1;
    const local = (r: DOMRect) => ({ x: r.left - hostRect.left, y: r.top - hostRect.top, w: r.width, h: r.height });
    const screenEl = document.querySelector("[data-phone-screen]");
    const phone = screenEl ? local(screenEl.getBoundingClientRect()) : { x: hostRect.width / 2 - 80, y: 80, w: 160, h: 340 };
    const stageEl = document.querySelector(".lk-stage-canvas");
    const stage = stageEl ? local(stageEl.getBoundingClientRect()) : { x: 0, y: 0, w: hostRect.width, h: hostRect.height };
    const globe = sceneBus.earth.r > 0
      ? { x: stage.x + sceneBus.earth.x, y: stage.y + sceneBus.earth.y, r: sceneBus.earth.r }
      : { x: phone.x - phone.w, y: phone.y + phone.h * 0.4, r: phone.h * 0.5 };
    const destroying = phase === "DESTROYING";

    const spawn = (x: number, y: number, power: number) => {
      const a = Math.random() * Math.PI * 2;
      const speed = (60 + Math.random() * 300) * power;
      const orbit = Math.random() < (destroying ? 0.3 : 0.45);
      const aroundGlobe = !destroying || Math.random() < 0.35;
      const f: Fragment = {
        x, y, z: 0, px: x, py: y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.8 - 30, vz: (Math.random() - 0.45) * 420,
        life: 0, max: destroying ? 1.5 + Math.random() * 1.15 : 1.1 + Math.random() * 0.9,
        size: 2.6 + Math.random() * 5.2, kind: pick([0, 0, 1, 1, 2, 2, 2, 3] as const),
        color: pick([LIME, LIME, UV, UV, CYAN]), red: destroying && Math.random() < 0.4,
        glyph: pick([...GLYPHS]), spin: Math.random() * 6.28, orbit,
        angle: Math.random() * Math.PI * 2, turn: (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.6),
        cx: aroundGlobe ? globe.x : phone.x + phone.w / 2, cy: aroundGlobe ? globe.y : phone.y + phone.h * 0.62,
        rx: aroundGlobe ? globe.r * (1.02 + Math.random() * 0.12) : phone.w * (1.15 + Math.random() * 0.5),
        ry: aroundGlobe ? globe.r * (0.25 + Math.random() * 0.2) : phone.h * (0.14 + Math.random() * 0.1),
      };
      parts.current.push(f);
    };

    if (destroying) {
      // Emit from each letter's own position on the screen.
      const el = document.querySelector("[data-demo-message]");
      const node = el?.firstChild;
      const origins: { x: number; y: number }[] = [];
      if (el && node && node.nodeType === Node.TEXT_NODE) {
        const range = document.createRange();
        const len = node.textContent?.length ?? 0;
        for (let i = 0; i < len; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width > 0) origins.push({ x: r.left - hostRect.left + r.width / 2, y: r.top - hostRect.top + r.height / 2 });
        }
      }
      if (!origins.length) origins.push({ x: phone.x + phone.w / 2, y: phone.y + phone.h * 0.6 });
      const per = Math.max(2, Math.round((density * 340) / origins.length));
      for (const o of origins) for (let i = 0; i < per; i++) spawn(o.x + (Math.random() - 0.5) * 6, o.y + (Math.random() - 0.5) * 6, 1);
    } else {
      emitUntil.current = performance.now() + 1900;
    }

    let last = performance.now();
    const frame = (now: number) => {
      const elapsed = now - last;
      const dt = Math.min(elapsed / 1000, 0.05);
      last = now;
      if (now < emitUntil.current) {
        const src = document.querySelector("[data-demo-source]");
        const r = src ? local(src.getBoundingClientRect()) : { x: phone.x + phone.w * 0.1, y: phone.y + phone.h * 0.55, w: phone.w * 0.8, h: 30 };
        const n = Math.min(14, Math.max(1, Math.round((elapsed / 1000) * 150 * density)));
        for (let i = 0; i < n; i++) spawn(r.x + Math.random() * r.w, r.y + Math.random() * r.h, 0.6);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, hostRect.width, hostRect.height);
      ctx.globalCompositeOperation = "lighter";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const alive: Fragment[] = [];
      for (const f of parts.current) {
        f.life += dt;
        const t = f.life / f.max;
        if (t >= 1) continue;
        alive.push(f);
        f.px = f.x; f.py = f.y;
        if (f.orbit && t > 0.22) {
          f.angle += f.turn * dt;
          const pull = 1 - Math.exp(-3.2 * dt);
          f.x += (f.cx + Math.cos(f.angle) * f.rx - f.x) * pull;
          f.y += (f.cy + Math.sin(f.angle) * f.ry - f.y) * pull;
          f.z += (Math.sin(f.angle) * 170 - f.z) * pull;
        } else {
          const drag = Math.exp(-1.5 * dt);
          f.vx *= drag; f.vy *= drag; f.vz *= drag;
          f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        }
        // Fragments that travel behind the phone are hidden by it.
        const behind = f.z < -25 && f.x > phone.x - 4 && f.x < phone.x + phone.w + 4 && f.y > phone.y - 4 && f.y < phone.y + phone.h + 4;
        if (behind) continue;
        const depth = Math.max(0.35, 1 + f.z * 0.0032);
        const fade = (1 - t) * (1 - t) * (f.z < 0 ? 0.6 : 1) * Math.min(1, f.life * 12);
        const size = f.size * depth * (1 - 0.65 * t);
        const k = f.red ? Math.min(1, t * 4.5) : 1;
        const rgb = [0, 1, 2].map((i) => { const base = f.color[i] ?? 0; const red = RED[i] ?? 0; return (f.red ? red + (base - red) * k : base) | 0; }).join(",");
        ctx.strokeStyle = `rgba(${rgb},${fade * 0.45})`;
        ctx.lineWidth = Math.max(0.6, size * 0.28);
        ctx.beginPath();
        ctx.moveTo(f.x - (f.x - f.px) * 3.5, f.y - (f.y - f.py) * 3.5);
        ctx.lineTo(f.x, f.y);
        ctx.stroke();
        ctx.fillStyle = `rgba(${rgb},${fade})`;
        if (f.kind === 0) {
          ctx.fillRect(f.x - size / 2, f.y - size / 2, size, size);
        } else if (f.kind === 1) {
          const s = size * 1.25;
          ctx.fillRect(f.x - s / 2, f.y - s / 2, s, s);
          ctx.fillStyle = `rgba(255,255,255,${fade * 0.55})`;
          ctx.beginPath();
          ctx.moveTo(f.x - s / 2, f.y - s / 2); ctx.lineTo(f.x - s / 2 + s * 0.35, f.y - s / 2 - s * 0.35);
          ctx.lineTo(f.x + s / 2 + s * 0.35, f.y - s / 2 - s * 0.35); ctx.lineTo(f.x + s / 2, f.y - s / 2);
          ctx.fill();
        } else if (f.kind === 2) {
          if (Math.random() < 0.12) f.glyph = pick([...GLYPHS]);
          ctx.font = `700 ${Math.max(7, size * 3)}px ui-monospace, monospace`;
          ctx.fillText(f.glyph, f.x, f.y);
        } else {
          f.spin += dt * 4;
          const s = size * 1.9;
          ctx.beginPath();
          ctx.moveTo(f.x + Math.cos(f.spin) * s, f.y + Math.sin(f.spin) * s);
          ctx.lineTo(f.x + Math.cos(f.spin + 2.5) * s * 0.5, f.y + Math.sin(f.spin + 2.5) * s * 0.5);
          ctx.lineTo(f.x + Math.cos(f.spin + 3.9) * s * 0.8, f.y + Math.sin(f.spin + 3.9) * s * 0.8);
          ctx.fill();
        }
      }
      parts.current = alive;
      if (alive.length || now < emitUntil.current) loop.current = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, hostRect.width, hostRect.height);
    };
    cancelAnimationFrame(loop.current);
    loop.current = requestAnimationFrame(frame);
    return () => {
      emitUntil.current = 0;
    };
  }, [phase, reduced]);

  useEffect(() => () => cancelAnimationFrame(loop.current), []);

  return <canvas ref={canvasRef} className="lk-fragments" aria-hidden="true" data-fragments />;
}
