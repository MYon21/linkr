import { ArrowRight, BatteryFull, Check, Eye, LockKeyhole, LockKeyholeOpen, RotateCcw, Signal, Trash2, Wifi } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EXPIRY_OPTIONS, isLinkConsumed, type DemoEvent, type DemoPhase, type Expiry } from "./demoMachine";
import { LinkrMark } from "./icons";

export type DemoProps = {
  phase: DemoPhase;
  send: (event: DemoEvent) => void;
  message: string;
  setMessage: (value: string) => void;
  expiry: Expiry;
  setExpiry: (value: Expiry) => void;
  usePassword: boolean;
  setUsePassword: (value: boolean) => void;
};

const GLYPHS = "01ΞΔλΣ#$%&@<>/{}*+=";
function Scramble({ length }: { length: number }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const make = () =>
      Array.from({ length: Math.min(Math.max(length, 24), 72) }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join("");
    setText(make());
    const id = window.setInterval(() => setText(make()), 90);
    return () => window.clearInterval(id);
  }, [length]);
  return <span aria-hidden="true">{text}</span>;
}

const STATUS: Record<DemoPhase, string> = {
  IDLE: "AWAITING MESSAGE",
  ENCRYPTING: "ENCRYPTING…",
  LINK_GENERATED: "SECURE LINK READY",
  RECIPIENT_READY: "A SECRET IS WAITING",
  REVEALED: "FOR YOUR EYES ONLY",
  DESTROYING: "DESTROYING…",
  DESTROYED: "MESSAGE DESTROYED",
};

/** The phone's interface. A simulation: nothing typed here is uploaded, stored or logged. */
export function SecretMessageDemo({ phase, send, message, setMessage, expiry, setExpiry, usePassword, setUsePassword }: DemoProps) {
  const open = phase === "REVEALED" || phase === "DESTROYING" || phase === "DESTROYED";
  const sample = message.trim() || "This message is for your eyes only.";
  return (
    <div className="lkp" data-phone-screen data-phase={phase}>
      <div className="lkp-statusbar" aria-hidden="true">
        <span>9:41</span>
        <i className="lkp-island" />
        <span className="lkp-status-icons"><Signal /><Wifi /><BatteryFull /></span>
      </div>
      <div className="lkp-logo"><LinkrMark /> Linkr</div>
      <div className="lkp-sim"><i /> SIMULATION</div>

      <div className={`lkp-lock ${open ? "is-open" : ""}`} aria-hidden="true">
        <span className="lkp-lock-ring r1" />
        <span className="lkp-lock-ring r2" />
        <span className="lkp-lock-pulse" key={phase} />
        {open ? <LockKeyholeOpen /> : <LockKeyhole />}
      </div>
      <div className="lkp-conn"><i /> {isLinkConsumed(phase) ? "LINK CONSUMED" : "SECURE CONNECTION"}</div>
      <h3 className="lkp-status" role="status" aria-live="polite">{STATUS[phase]}</h3>

      {phase === "IDLE" && (
        <form className="lkp-body" onSubmit={(e) => { e.preventDefault(); send("GENERATE"); }}>
          <label className="sr-only" htmlFor="lk-demo-message">Sample message (demo only, never uploaded)</label>
          <textarea id="lk-demo-message" className="lkp-message" value={message} maxLength={90} rows={2} onChange={(e) => setMessage(e.target.value)} placeholder="Type a made-up message" />
          <fieldset className="lkp-expiry">
            <legend><i /> EXPIRATION</legend>
            <div>
              {EXPIRY_OPTIONS.map((option) => (
                <button type="button" key={option} className={option === expiry ? "is-on" : ""} aria-pressed={option === expiry} onClick={() => setExpiry(option)}>
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="lkp-check">
            <input type="checkbox" checked={usePassword} onChange={(e) => setUsePassword(e.target.checked)} />
            <span className="lkp-box">{usePassword && <Check />}</span>
            Optional password
            {usePassword && <em>••••••</em>}
          </label>
          <Button type="submit" variant="brand" className="lkp-cta">GENERATE SECURE LINK <ArrowRight /></Button>
        </form>
      )}

      {phase === "ENCRYPTING" && (
        <div className="lkp-body">
          <div className="lkp-message is-cipher" data-demo-source><Scramble length={sample.length} /></div>
          <div className="lkp-progress"><span /></div>
          <p className="lkp-hint">Scrambling your sample. Simulated on this page only.</p>
        </div>
      )}

      {phase === "LINK_GENERATED" && (
        <div className="lkp-body">
          <div className="lkp-link"><LinkrMark /><span>linkr.demo/s/x7Q-simulated</span></div>
          <p className="lkp-hint">Expires in {expiry}{usePassword ? " · password on" : ""}. One read only.</p>
          <Button variant="brand" className="lkp-cta" onClick={() => send("OPEN_LINK")}>OPEN AS RECIPIENT <ArrowRight /></Button>
        </div>
      )}

      {phase === "RECIPIENT_READY" && (
        <div className="lkp-body">
          <div className="lkp-message is-sealed">Someone sent you a secret. It can be opened once.</div>
          <p className="lkp-hint">Nothing is read until you choose to reveal it.</p>
          <Button variant="brand" className="lkp-cta" onClick={() => send("REVEAL")}><Eye /> REVEAL MESSAGE</Button>
        </div>
      )}

      {(phase === "REVEALED" || phase === "DESTROYING") && (
        <div className="lkp-body">
          <div className={`lkp-message is-revealed ${phase === "DESTROYING" ? "is-breaking" : ""}`}><span data-demo-message>{sample}</span></div>
          <p className="lkp-hint">{phase === "REVEALED" ? "This link is now consumed. Closing destroys the message." : "Breaking the message apart…"}</p>
          <Button variant="quiet" className="lkp-cta is-danger" disabled={phase === "DESTROYING"} onClick={() => send("CLOSE")}><Trash2 /> CLOSE &amp; DESTROY</Button>
        </div>
      )}

      {phase === "DESTROYED" && (
        <div className="lkp-body">
          <p className="lkp-gone">THIS LINK CAN NO LONGER BE USED.</p>
          <p className="lkp-hint">A second attempt finds nothing. The sample has been cleared from this page.</p>
          <Button variant="quiet" className="lkp-cta" onClick={() => send("RESET")}><RotateCcw /> RESET DEMO</Button>
        </div>
      )}
    </div>
  );
}
