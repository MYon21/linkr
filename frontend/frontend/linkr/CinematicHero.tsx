import { Link } from "@tanstack/react-router";
import { ArrowRight, CircleCheck, Link2, Play, Shield, Timer, Zap } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { DemoPhase } from "./demoMachine";
import { FloatingSecurityCard, type SecurityCard } from "./FloatingSecurityCard";
import { FragmentsIcon } from "./icons";
import { MessageFragmentation } from "./MessageFragmentation";
import { ResponsiveHeroFallback } from "./ResponsiveHeroFallback";

const CinematicScene = lazy(() => import("./scene/CinematicScene"));

const CARDS: SecurityCard[] = [
  { id: "encrypted", slot: "tl", tone: "lime", icon: Shield, title: "ENCRYPTED MESSAGES", summary: "Encrypted in your browser.", detail: "Your message is locked on your own device before it goes anywhere. Storage only ever holds scrambled text; the key rides inside the link you share." },
  { id: "expiration", slot: "tr", tone: "uv", icon: Timer, title: "AUTO EXPIRATION", summary: "Choose when your secret expires.", detail: "Set a lifetime of 5 minutes, 1 hour or 24 hours. If nobody opens the link in time, the secret stops being available." },
  { id: "single-use", slot: "bl", tone: "lime", icon: Link2, title: "SINGLE-USE ACCESS", summary: "One successful message retrieval.", detail: "The link works for one intentional reveal. Link previews and scanners don't count: the reader has to choose to open it." },
  { id: "self-destruct", slot: "br", tone: "uv", icon: FragmentsIcon, title: "SELF-DESTRUCT", summary: "The link becomes unusable after retrieval.", detail: "Once the message has been read, the same link returns nothing. A reader can still screenshot or copy what they saw; no tool can prevent that." },
];

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function canUseWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

type Props = { phase: DemoPhase; screen: ReactNode; reduced: boolean; onDemo: () => void };

export function CinematicHero({ phase, screen, reduced, onDemo }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"pending" | "webgl" | "fallback">("pending");
  const [inView, setInView] = useState(true);
  const [openCard, setOpenCard] = useState<string | null>(null);

  useEffect(() => {
    setMode(canUseWebGL() ? "webgl" : "fallback");
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const pull = (e: React.PointerEvent<HTMLElement>) => {
    if (reduced || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 14;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 10;
    e.currentTarget.style.transform = `translate(${x}px, ${y}px)`;
  };

  const fallback = <ResponsiveHeroFallback screen={screen} />;
  return (
    <section className="lk-hero lk-wrap" id="top" aria-label="Introducing Linkr" data-phase={phase}>
      <div className="lk-floor" aria-hidden="true" />
      <div className="lk-hero-copy">
        <p className="lk-eyebrow"><Zap /> THE NEXT GENERATION OF PRIVATE MESSAGING</p>
        <h1 className="lk-headline">
          <span>ONE MESSAGE.</span> <span>ONE LINK.</span> <span>ONE READ.</span> <span className="lk-gone">GONE.</span>
        </h1>
        <p className="lk-lede">Share encrypted private messages through secure, single-use links. Once your recipient retrieves the message, the link becomes unusable.</p>
        <div className="lk-hero-actions">
          <Button asChild variant="brand" size="lg" className="lk-cta-main">
            <Link to="/create" onPointerMove={pull} onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}>CREATE A SECRET <ArrowRight /></Link>
          </Button>
          <Button variant="quiet" size="lg" className="lk-cta-demo" onClick={onDemo}>
            <span className="lk-play"><Play /></span> EXPERIENCE DEMO
          </Button>
        </div>
        <ul className="lk-trust">
          <li><CircleCheck /> No Account Required</li>
          <li><CircleCheck /> Client-Side Encryption</li>
          <li><CircleCheck /> Single-Use Access</li>
        </ul>
      </div>

      <div className="lk-stage" id="demo">
        <div className="lk-stage-canvas" ref={stage}>
          {mode === "webgl" ? (
            <SceneBoundary fallback={fallback}>
              <Suspense fallback={fallback}>
                <CinematicScene screen={screen} active={inView} reduced={reduced} />
              </Suspense>
            </SceneBoundary>
          ) : mode === "fallback" ? fallback : null}
        </div>
        <div className="lk-float-cards">
          {CARDS.map((card) => (
            <FloatingSecurityCard key={card.id} card={card} open={openCard === card.id} onToggle={setOpenCard} />
          ))}
        </div>
      </div>
      <MessageFragmentation phase={phase} reduced={reduced} />
    </section>
  );
}
