import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { playTone, setSoundEnabled, soundEnabled } from "./sound";

export function SoundToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(soundEnabled());
  }, []);

  return (
    <button
      type="button"
      className="btn-ghost sound-toggle"
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      onClick={() => {
        const next = !on;
        setSoundEnabled(next);
        setOn(next);
        if (next) playTone("tick");
      }}
    >
      {on ? <Volume2 /> : <VolumeX />}
      <span>{on ? "On" : "Off"}</span>
    </button>
  );
}
