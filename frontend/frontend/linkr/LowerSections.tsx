import { Link } from "@tanstack/react-router";
import { ArrowRight, EyeOff, Hand, KeyRound, Link2, PenLine, Play } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { FragmentsIcon, LinkrMark } from "./icons";

const STEPS = [
  { icon: PenLine, title: "WRITE YOUR SECRET", text: "Type the message, choose how long it may live and add a password if you like." },
  { icon: Link2, title: "SHARE ONE LINK", text: "Linkr hands you a single-use link. Send it to the one person it is meant for." },
  { icon: FragmentsIcon, title: "ONE READ. GONE.", text: "The first intentional reveal shows the message. After that, the link has nothing left to give." },
];

const PRINCIPLES = [
  { icon: KeyRound, title: "The key stays with the link", text: "The message is encrypted in the browser with AES-256-GCM. Storage sees only scrambled text." },
  { icon: Hand, title: "Reading is a deliberate act", text: "Opening a link shows a reveal button first, so a link preview or scanner does not use up the one read." },
  { icon: EyeOff, title: "What Linkr cannot do", text: "A reader can still screenshot or copy what they saw. Linkr never claims to prevent that." },
];

const FAQ = [
  { q: "What is Linkr?", a: "A way to share a private message through a link that works once. After the message is read, the same link no longer works." },
  { q: "Can I send a real secret today?", a: "Yes. Choose Create a Secret to write a message, encrypt it in your browser and get a single-use link. The phone on this page is only a demonstration and never sends anything." },
  { q: "Who can open my link?", a: "Whoever opens it first. Anyone who has the link could be that first reader, so send it directly to the person it's for." },
  { q: "Can the recipient keep a copy?", a: "Yes. A reader can take a screenshot or copy the text. One-time links limit how long a message exists, not what a reader does with it." },
  { q: "Do I need an account?", a: "No. Linkr is designed to work without sign-up, profiles or message history." },
];

export function HowItWorks({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="lk-section lk-wrap" id="how-it-works">
      <header className="lk-section-head">
        <h2><span>THREE STEPS.</span> <em>ZERO LOOSE ENDS.</em></h2>
        <p>From a private thought to a link that works exactly once.</p>
      </header>
      <ol className="lk-steps">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className={`lk-glass ${i === 1 ? "is-uv" : "is-lime"}`}>
            <span className="lk-step-no">0{i + 1}</span>
            <Icon />
            <strong>{title}</strong>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <div className="lk-workflow-actions">
        <Button asChild variant="brand" size="lg"><Link to="/create">CREATE A SECRET <ArrowRight /></Link></Button>
        <Button variant="quiet" size="lg" className="lk-cta-demo" onClick={onDemo}><span className="lk-play"><Play /></span> WATCH IT ON THE PHONE</Button>
      </div>
    </section>
  );
}

export function SecuritySection() {
  return (
    <section className="lk-section lk-wrap" id="security">
      <header className="lk-section-head">
        <h2><span>PRIVATE BY DESIGN.</span> <em>HONEST ABOUT LIMITS.</em></h2>
        <p>How Linkr is designed to protect a message, and where that protection ends.</p>
      </header>
      <ul className="lk-principles">
        {PRINCIPLES.map(({ icon: Icon, title, text }) => (
          <li key={title}><Icon /><div><strong>{title}</strong><p>{text}</p></div></li>
        ))}
      </ul>
      <p className="lk-preview-note">The phone above is a demonstration. Real messages are created from Create a Secret.</p>
    </section>
  );
}

export function FaqSection() {
  return (
    <section className="lk-section lk-wrap lk-faq" id="faq">
      <header className="lk-section-head">
        <h2><span>QUESTIONS.</span> <em>STRAIGHT ANSWERS.</em></h2>
      </header>
      <Accordion type="single" collapsible className="lk-faq-list">
        {FAQ.map(({ q, a }) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger>{q}</AccordionTrigger>
            <AccordionContent>{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function LinkrFooter() {
  return (
    <footer className="lk-footer">
      <div className="lk-wrap lk-footer-inner">
        <div>
          <a className="lk-brand" href="#top" aria-label="Linkr home"><LinkrMark /> Linkr</a>
          <p className="lk-footer-tag">PRIVATE BY DESIGN.</p>
          <p className="lk-footer-line">ONE MESSAGE. ONE LINK. ONE READ. <em>GONE.</em></p>
        </div>
        <nav aria-label="Footer">
          <Link to="/create">Create a Secret</Link>
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#security">Security</a>
          <a href="#faq">FAQ</a>
        </nav>
      </div>
      <div className="lk-wrap lk-footer-legal">
        <span>© 2026 Linkr · Private by design.</span>
        <span>Earth imagery: NASA Blue Marble (public domain) · Night lights and clouds: Solar System Scope, CC BY 4.0. The network on the globe is illustrative.</span>
      </div>
    </footer>
  );
}
