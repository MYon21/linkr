import { useEffect, useRef, useState } from "react";
import { countdownTone, formatClock, remainingMs } from "./rules";

const R = 52;
const C = 2 * Math.PI * R;

function beep(ctx: AudioContext, freq: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.2);
}

/** Counts down to an absolute deadline; hidden or sleeping tabs cannot extend it. */
export function MessageCountdown({ deadline, totalMs, audio, onExpire }: { deadline: number; totalMs: number; audio: AudioContext | null; onExpire: () => void }) {
  const [left, setLeft] = useState(() => remainingMs(deadline, Date.now()));
  const expire = useRef(onExpire);
  expire.current = onExpire;
  const lastBeep = useRef(-1);

  useEffect(() => {
    let fired = false;
    const check = () => {
      const ms = remainingMs(deadline, Date.now());
      setLeft(ms);
      if (ms <= 0 && !fired) {
        fired = true;
        expire.current();
      }
    };
    check();
    const id = window.setInterval(check, 200);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [deadline]);

  const tone = countdownTone(left, totalMs);
  const second = Math.ceil(left / 1000);
  useEffect(() => {
    if (audio && tone === "red" && second !== lastBeep.current && second > 0) {
      lastBeep.current = second;
      beep(audio, 880);
    }
  }, [audio, tone, second]);

  const fraction = totalMs > 0 ? left / totalMs : 0;
  return (
    <div className="ls-countdown" data-tone={tone} role="timer" aria-label={`Message disappears in ${formatClock(left)}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ls-ring-track" cx="60" cy="60" r={R} />
        <circle className="ls-ring-bar" cx="60" cy="60" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - fraction)} />
      </svg>
      <span className="ls-pulse" aria-hidden="true" />
      <strong data-testid="countdown">{formatClock(left)}</strong>
      <small>until it's gone</small>
    </div>
  );
}
