import { ChevronDown, Link2, LockKeyhole, Shield, Sparkles, Timer } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import "./spatial-hero.css";

export type DemoPhase = "compose" | "encrypt" | "link" | "reveal" | "consumed" | "destroyed";

const phases: { id: DemoPhase; label: string }[] = [
  { id: "compose", label: "Awaiting message" },
  { id: "encrypt", label: "Encrypting message" },
  { id: "link", label: "Secure link generated" },
  { id: "reveal", label: "Awaiting recipient" },
  { id: "consumed", label: "Link consumed" },
  { id: "destroyed", label: "Message destroyed" },
];

const panels = [
  {
    id: "encrypt",
    phase: "encrypt" as DemoPhase,
    place: "nw",
    icon: Shield,
    title: "End-to-end encryption",
    text: "Your message is encrypted locally in your browser.",
    more: "The real composer seals text with AES-256-GCM before upload. This phone is a simulation and does not send anything.",
  },
  {
    id: "expire",
    phase: "compose" as DemoPhase,
    place: "ne",
    icon: Timer,
    title: "Auto expiration",
    text: "Choose when your secret message becomes unavailable.",
    more: "A real link stops working at the time you choose, from 5 minutes through 7 days, even if cleanup has not run.",
  },
  {
    id: "once",
    phase: "link" as DemoPhase,
    place: "sw",
    icon: Link2,
    title: "Single-use link",
    text: "Only one successful retrieval is permitted.",
    more: "Opening the address does not consume it. One intentional reveal deletes the stored ciphertext.",
  },
  {
    id: "gone",
    phase: "destroyed" as DemoPhase,
    place: "se",
    icon: Sparkles,
    title: "Self-destruct",
    text: "Once retrieved, the message cannot be retrieved again.",
    more: "Clearing the screen only hides the text here. A real consumed link cannot be fetched a second time.",
  },
];

const trust = [
  {
    title: "AES-256-GCM encryption",
    text: "The composer encrypts with a 256-bit key in this browser. The server stores ciphertext.",
  },
  {
    title: "Single-use retrieval",
    text: "One successful reveal deletes the payload. A later request receives nothing.",
  },
  {
    title: "Automatic expiration",
    text: "Unread messages become unavailable at the selected time.",
  },
  {
    title: "No account required",
    text: "Basic messages do not ask who you are.",
  },
];

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SpatialHero({ startToken = 0 }: { startToken?: number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sampleId = useId();
  const [phase, setPhase] = useState<DemoPhase>("compose");
  const [sample, setSample] = useState("Meet at the north gate, 9pm.");
  const [hours, setHours] = useState("24 hours");
  const [locked, setLocked] = useState(false);
  const [denied, setDenied] = useState(false);
  const [openPanel, setOpenPanel] = useState<string | null>(null);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    node.dataset["holoReady"] = "1";
    if (reducedMotion()) return;
    const observer = new IntersectionObserver(
      ([entry]) => node.classList.toggle("is-paused", !entry?.isIntersecting),
      { threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (startToken < 1) return;
    setPhase("compose");
    setDenied(false);
    stageRef.current?.scrollIntoView({
      behavior: reducedMotion() ? "auto" : "smooth",
      block: "center",
    });
    document.getElementById(sampleId)?.focus();
  }, [startToken, sampleId]);

  useEffect(() => {
    if (phase !== "encrypt" || reducedMotion()) return;
    const timer = window.setTimeout(() => setPhase("link"), 1800);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || reducedMotion()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--px", String((event.clientX - rect.left) / rect.width - 0.5));
    event.currentTarget.style.setProperty("--py", String((event.clientY - rect.top) / rect.height - 0.5));
  };

  const showLink = () => {
    setDenied(false);
    setPhase("encrypt");
  };

  return (
    <div
      className="holo-stage"
      id="spatial-demo"
      ref={stageRef}
      data-phase={phase}
      onPointerMove={tilt}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty("--px", "0");
        event.currentTarget.style.setProperty("--py", "0");
      }}
    >
      <div className="holo-layout">
        <div className="card-col">
          {panels
            .filter((panel) => panel.place === "nw" || panel.place === "sw")
            .map((panel) => (
              <FloatingSecurityCard
                key={panel.id}
                {...panel}
                open={openPanel === panel.id}
                onSelect={() => {
                  setOpenPanel((current) => (current === panel.id ? null : panel.id));
                  setDenied(false);
                  setPhase(panel.phase);
                }}
              />
            ))}
        </div>
        <div className="holo-canvas">
        <div className="floor" aria-hidden="true" />
        <DigitalGlobe />
        <EncryptionOrbit />
        <HolographicPlatform />
        <div className="phone-float">
          <div className="device">
            <span className="device-edge edge-left" />
            <span className="device-edge edge-right" />
            <span className="device-edge edge-top" />
            <span className="device-edge edge-bottom" />
            <HolographicPhone
            phase={phase}
            sample={sample}
            sampleId={sampleId}
            hours={hours}
            locked={locked}
            denied={denied}
            onSample={setSample}
            onHours={setHours}
            onLocked={setLocked}
            onGenerate={showLink}
            onRecipient={() => setPhase("reveal")}
            onReveal={() => {
              setDenied(false);
              setPhase("consumed");
            }}
            onDeny={() => setDenied(true)}
            onClear={() => setPhase("destroyed")}
            onReset={() => {
              setDenied(false);
              setOpenPanel(null);
              setPhase("compose");
            }}
          />
          </div>
          <span className="phone-shadow" />
        </div>
        <MessageFragments phase={phase} />
        </div>
        <div className="card-col">
          {panels
            .filter((panel) => panel.place === "ne" || panel.place === "se")
            .map((panel) => (
              <FloatingSecurityCard
                key={panel.id}
                {...panel}
                open={openPanel === panel.id}
                onSelect={() => {
                  setOpenPanel((current) => (current === panel.id ? null : panel.id));
                  setDenied(false);
                  setPhase(panel.phase);
                }}
              />
            ))}
        </div>
      </div>
    </div>
  );
}

function DigitalGlobe() {
  return (
    <div className="globe" aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <defs>
          <radialGradient id="globe-ocean" cx="36%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#2a6cb0" />
            <stop offset="42%" stopColor="#12315f" />
            <stop offset="100%" stopColor="#05060a" />
          </radialGradient>
          <radialGradient id="globe-atmo" cx="50%" cy="50%" r="50%">
            <stop offset="62%" stopColor="#37ddf5" stopOpacity="0" />
            <stop offset="82%" stopColor="#37ddf5" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8b3dff" stopOpacity="0.85" />
          </radialGradient>
          <clipPath id="globe-disc">
            <circle cx="100" cy="100" r="74" />
          </clipPath>
        </defs>
        <circle cx="100" cy="100" r="90" fill="url(#globe-atmo)" />
        <g clipPath="url(#globe-disc)">
          <circle cx="100" cy="100" r="74" fill="url(#globe-ocean)" />
          <g className="globe-spin">
            <ellipse cx="100" cy="100" rx="74" ry="24" />
            <ellipse cx="100" cy="100" rx="74" ry="48" />
            <ellipse cx="100" cy="100" rx="24" ry="74" />
            <ellipse cx="100" cy="100" rx="48" ry="74" />
            <path className="land" d="M48 46c7-6 16-2 18 7 3 10-3 14 0 24 3 12-5 18-2 30 3 8-3 16-10 18-7-6-12-10-9-22 2-10-5-14-2-26 2-12-1-24 5-31z" />
            <path className="land" d="M54 124c7-2 13 5 11 13 4 8-1 16-8 20-7-2-13-9-11-17 1-6 3-13 8-16z" />
            <path className="land lime" d="M98 56c9-5 18 1 16 10 7 5 4 14-3 18 2 16-5 30-14 34-7-8-12-22-7-36-2-10 1-22 8-26z" />
            <path className="land" d="M120 60c18-8 38 2 36 16 9 7 4 18-8 20-5 9-16 11-23 4-9-2-16-12-11-20 1-9-5-14 6-20z" />
            <path className="land lime" d="M146 126c9-2 15 5 13 11-2 7-11 9-16 4-2-5-2-12 3-15z" />
            <path className="arc" d="M62 84c24 10 42-8 66 6" />
            <path className="arc violet" d="M76 116c20-12 40 6 58-2" />
            <circle className="node" cx="70" cy="78" r="1.6" />
            <circle className="node" cx="112" cy="90" r="1.6" />
            <circle className="node lime" cx="138" cy="84" r="1.5" />
          </g>
        </g>
        <ellipse className="globe-shine" cx="70" cy="58" rx="26" ry="14" />
        <circle cx="100" cy="100" r="74" className="globe-rim" />
        <circle cx="72" cy="78" r="2.4" className="signal lime" />
        <circle cx="126" cy="104" r="2.2" className="signal violet" />
        <circle cx="110" cy="70" r="1.8" className="signal cyan" />
      </svg>
    </div>
  );
}

function EncryptionOrbit() {
  return (
    <div className="orbits" aria-hidden="true">
      <svg className="orbit-back" viewBox="0 0 400 280">
        <ellipse className="ring-track violet" cx="200" cy="150" rx="168" ry="58" />
        <ellipse className="ring violet" cx="200" cy="150" rx="168" ry="58" />
        <ellipse className="ring-track cyan" cx="200" cy="156" rx="128" ry="40" />
        <ellipse className="ring cyan" cx="200" cy="156" rx="128" ry="40" />
      </svg>
      <svg className="orbit-front" viewBox="0 0 400 90">
        <path className="ring-track lime" d="M16 24C78 70 160 82 236 64c52-12 96-40 148-54" />
        <path className="swoosh" d="M16 24C78 70 160 82 236 64c52-12 96-40 148-54" />
      </svg>
    </div>
  );
}

function HolographicPlatform() {
  return (
    <svg className="platform" viewBox="0 0 400 150" aria-hidden="true">
      <ellipse className="disc outer" cx="200" cy="92" rx="186" ry="48" />
      <ellipse className="disc" cx="200" cy="92" rx="150" ry="36" />
      <ellipse className="disc violet" cx="200" cy="92" rx="112" ry="26" />
      <ellipse className="disc cyan" cx="200" cy="92" rx="74" ry="16" />
      <ellipse className="core" cx="200" cy="92" rx="26" ry="8" />
    </svg>
  );
}

function FloatingSecurityCard({
  place,
  icon: Icon,
  title,
  text,
  more,
  open,
  onSelect,
}: (typeof panels)[number] & { open: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={`holo-card ${place}${open ? " is-open" : ""}`} aria-expanded={open} onClick={onSelect}>
      <Icon className="card-icon" aria-hidden="true" />
      <strong>{title}</strong>
      <span>{text}</span>
      {open ? <em>{more}</em> : null}
      <i className="card-toggle">{open ? "Close" : "More"}</i>
      <ChevronDown aria-hidden="true" />
    </button>
  );
}

const fragmentGlyphs = ["0", "1", "▪", "#", "·", "▢"];

function MessageFragments({ phase }: { phase: DemoPhase }) {
  if (phase !== "encrypt" && phase !== "reveal" && phase !== "destroyed") return null;
  const count = phase === "destroyed" ? 36 : phase === "encrypt" ? 20 : 10;
  return (
    <div className={`fragments is-${phase}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2 + index * 0.2;
        const distance = 70 + (index % 6) * 22;
        return (
          <span
            key={`${phase}-${index}`}
            style={{
              ["--dx" as string]: `${Math.cos(angle) * distance}px`,
              ["--dy" as string]: `${Math.sin(angle) * distance - 20}px`,
              ["--i" as string]: index,
            }}
          >
            {fragmentGlyphs[index % fragmentGlyphs.length]}
          </span>
        );
      })}
    </div>
  );
}

function HolographicPhone(props: {
  phase: DemoPhase;
  sample: string;
  sampleId: string;
  hours: string;
  locked: boolean;
  denied: boolean;
  onSample: (value: string) => void;
  onHours: (value: string) => void;
  onLocked: (value: boolean) => void;
  onGenerate: () => void;
  onRecipient: () => void;
  onReveal: () => void;
  onDeny: () => void;
  onClear: () => void;
  onReset: () => void;
}) {
  const status = phases.find((item) => item.id === props.phase)?.label ?? "";
  return (
    <div className="phone">
      <div className="phone-glass">
        <p className="phone-sim">Simulation. Nothing is uploaded.</p>
        <header className="phone-top">
          <LockKeyhole aria-hidden="true" />
          <span>Linkr</span>
          <em>Secure connection</em>
        </header>
        <p className="phone-status" role="status">
          {status}
        </p>
        <SecretMessageDemo {...props} />
      </div>
    </div>
  );
}

function SecretMessageDemo({
  phase,
  sample,
  sampleId,
  hours,
  locked,
  denied,
  onSample,
  onHours,
  onLocked,
  onGenerate,
  onRecipient,
  onReveal,
  onDeny,
  onClear,
  onReset,
}: {
  phase: DemoPhase;
  sample: string;
  sampleId: string;
  hours: string;
  locked: boolean;
  denied: boolean;
  onSample: (value: string) => void;
  onHours: (value: string) => void;
  onLocked: (value: boolean) => void;
  onGenerate: () => void;
  onRecipient: () => void;
  onReveal: () => void;
  onDeny: () => void;
  onClear: () => void;
  onReset: () => void;
}) {
  if (phase === "compose" || phase === "encrypt") {
    return (
      <div className={phase === "encrypt" ? "is-sealing" : undefined}>
        <label htmlFor={sampleId}>Sample message</label>
        <textarea
          id={sampleId}
          value={sample}
          maxLength={180}
          disabled={phase === "encrypt"}
          onChange={(event) => onSample(event.target.value)}
        />
        <p className="phone-meta">Expiration</p>
        <div className="phone-choices">
          {["5 minutes", "1 hour", "24 hours"].map((item) => (
            <button key={item} type="button" aria-pressed={hours === item} onClick={() => onHours(item)}>
              {item}
            </button>
          ))}
        </div>
        <label className="phone-check">
          <input type="checkbox" checked={locked} onChange={(event) => onLocked(event.target.checked)} />
          Optional password
        </label>
        <p className="phone-meta">{phase === "encrypt" ? "a8f3··91ab··c21e" : "Single-use. Ciphertext only."}</p>
        <button type="button" className="phone-go" onClick={onGenerate} disabled={phase === "encrypt" || !sample.trim()}>
          {phase === "encrypt" ? "Encrypting…" : "Generate Secure Link"}
        </button>
      </div>
    );
  }

  if (phase === "link") {
    return (
      <div>
        <p className="phone-link">linkr.demo/m/4f9c…#not-a-key</p>
        <p className="phone-meta">
          Simulated link. Expires in {hours}. {locked ? "Password required." : "No password."} Not stored.
        </p>
        <button type="button" className="phone-go" onClick={onRecipient}>
          Show recipient
        </button>
      </div>
    );
  }

  if (phase === "reveal") {
    return (
      <div className="phone-lock">
        <LockKeyhole aria-hidden="true" />
        <p>A fictional message is waiting. Revealing it consumes this simulated link.</p>
        <button type="button" className="phone-go" onClick={onReveal}>
          Reveal Secret
        </button>
      </div>
    );
  }

  if (phase === "consumed") {
    return (
      <div>
        <p className="phone-read">{sample}</p>
        {denied ? <p className="phone-deny">Retrieval denied. This simulated link was already used.</p> : null}
        <button type="button" className="phone-ghost" onClick={onDeny}>
          Open the link again
        </button>
        <button type="button" className="phone-go" onClick={onClear}>
          Clear message
        </button>
      </div>
    );
  }

  return <DestructionAnimation onReset={onReset} />;
}

function DestructionAnimation({ onReset }: { onReset: () => void }) {
  return (
    <div className="phone-destroyed">
      <div className="phone-bits" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} style={{ ["--i" as string]: index }} />
        ))}
      </div>
      <p>Message destroyed.</p>
      <p>This link can no longer be used.</p>
      <button type="button" className="phone-go" onClick={onReset}>
        Reset Demo
      </button>
    </div>
  );
}

export function SecurityTrustBar() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="trust-bar">
      {trust.map((item) => (
        <li key={item.title}>
          <button
            type="button"
            aria-expanded={open === item.title}
            onClick={() => setOpen((current) => (current === item.title ? null : item.title))}
          >
            <Shield aria-hidden="true" />
            {item.title}
          </button>
          {open === item.title ? <p>{item.text}</p> : null}
        </li>
      ))}
    </ul>
  );
}
