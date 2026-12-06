import { useCallback, useEffect, useReducer, useState } from "react";
import { CinematicHero } from "./linkr/CinematicHero";
import { DEFAULT_MESSAGE, DESTROY_MS, ENCRYPT_MS, nextPhase, type DemoEvent, type Expiry } from "./linkr/demoMachine";
import { LinkrNavigation } from "./linkr/LinkrNavigation";
import { FaqSection, HowItWorks, LinkrFooter, SecuritySection } from "./linkr/LowerSections";
import { sceneBus } from "./linkr/scene/sceneBus";
import { SecretMessageDemo } from "./linkr/SecretMessageDemo";
import { SecurityCapabilitiesBar } from "./linkr/SecurityCapabilitiesBar";
import { SecurityFeatureGrid } from "./linkr/SecurityFeatureGrid";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduced;
}

const showPhone = () =>
  document.getElementById("demo")?.scrollIntoView({ block: "center", behavior: "smooth" });

export function LinkrLanding() {
  const [phase, send] = useReducer(nextPhase, "IDLE");
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [expiry, setExpiry] = useState<Expiry>("24 hours");
  const [usePassword, setUsePassword] = useState(false);
  const reduced = usePrefersReducedMotion();

  // The demo is a self-contained simulation: timers only, no network, no storage.
  useEffect(() => {
    sceneBus.phase = phase;
    sceneBus.phaseAt = performance.now();
    const auto: Partial<Record<typeof phase, [DemoEvent, number]>> = {
      ENCRYPTING: ["ENCRYPTED", reduced ? 500 : ENCRYPT_MS],
      DESTROYING: ["FRAGMENTS_DONE", reduced ? 400 : DESTROY_MS],
    };
    const next = auto[phase];
    if (!next) return;
    const id = window.setTimeout(() => send(next[0]), next[1]);
    return () => window.clearTimeout(id);
  }, [phase, reduced]);

  const dispatch = useCallback((event: DemoEvent) => {
    if (event === "RESET") {
      setMessage(DEFAULT_MESSAGE);
      setExpiry("24 hours");
      setUsePassword(false);
    }
    send(event);
  }, []);

  const playDemo = useCallback(() => {
    dispatch("RESET");
    showPhone();
    window.setTimeout(() => send("GENERATE"), 600);
  }, [dispatch]);

  const screen = (
    <SecretMessageDemo phase={phase} send={dispatch} message={message} setMessage={setMessage} expiry={expiry} setExpiry={setExpiry} usePassword={usePassword} setUsePassword={setUsePassword} />
  );

  return (
    <div className="lk-page">
      <div className="lk-env" aria-hidden="true"><i /><i /><i /></div>
      <LinkrNavigation />
      <main>
        <CinematicHero phase={phase} screen={screen} reduced={reduced} onDemo={playDemo} />
        <section className="lk-features lk-wrap" id="features" aria-label="Security features">
          <SecurityCapabilitiesBar />
          <div className="lk-intro">
            <h2><span>POWERFUL SECURITY.</span> <em>WITHOUT THE COMPLEXITY.</em></h2>
            <p>Everything you need to share private, temporary messages through a simple and secure experience.</p>
          </div>
          <SecurityFeatureGrid />
        </section>
        <HowItWorks onDemo={playDemo} />
        <SecuritySection />
        <FaqSection />
      </main>
      <LinkrFooter />
    </div>
  );
}
