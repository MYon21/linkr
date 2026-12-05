const storageKey = "linkr-sound";

let audio: AudioContext | null = null;

export function soundEnabled(): boolean {
  return typeof sessionStorage !== "undefined" && sessionStorage.getItem(storageKey) === "1";
}

export function setSoundEnabled(on: boolean): void {
  sessionStorage.setItem(storageKey, on ? "1" : "0");
}

const tones = {
  tick: { from: 740, to: 980, ms: 0.12 },
  seal: { from: 420, to: 860, ms: 0.18 },
  reveal: { from: 520, to: 1040, ms: 0.22 },
  gone: { from: 240, to: 70, ms: 0.38 },
} as const;

export function playTone(kind: keyof typeof tones): void {
  if (typeof window === "undefined" || !soundEnabled()) return;
  const AudioCtx = window.AudioContext;
  if (!AudioCtx) return;
  audio ??= new AudioCtx();
  if (audio.state === "suspended") void audio.resume();
  const tone = tones[kind];
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(tone.from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, tone.to), now + tone.ms);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.04, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.ms);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + tone.ms + 0.02);
}
