import { useEffect, useRef, useState, type PointerEvent } from "react";
import { EyeOff, KeyRound, Link2, LockKeyhole, Timer, Undo2 } from "lucide-react";
import { SecretNav } from "../src/secret/SecretNav";
import { SecurityTrustBar, SpatialHero } from "../src/secret/hero/SpatialHero";

const features = [
  {
    icon: LockKeyhole,
    title: "Encrypted Messages",
    text: "AES-256-GCM runs in your browser. The server receives ciphertext.",
  },
  {
    icon: Link2,
    title: "Self-Destructing Links",
    text: "One successful reveal deletes the stored payload. The next request gets nothing.",
  },
  {
    icon: KeyRound,
    title: "Password Protection",
    text: "An optional password is mixed into the key. The password is not stored.",
  },
  {
    icon: Timer,
    title: "Automatic Expiration",
    text: "Unread messages stop working at the time you choose, even before cleanup runs.",
  },
  {
    icon: EyeOff,
    title: "Account-Free Access",
    text: "Basic messages do not need an account, and Linkr does not ask who you are.",
  },
  {
    icon: Undo2,
    title: "Sender-Controlled Revocation",
    text: "A separate secret lets you destroy a message that has not been read yet.",
  },
];

const drift = ["a8f3", "91ab", "c21e", "77d0", "••••", "#····", "gcm", "1×", "0x7e", "gone", "nonce", "····"];

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function magnet(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse" || reducedMotion()) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - (rect.left + rect.width / 2)) * 0.18;
  const y = (event.clientY - (rect.top + rect.height / 2)) * 0.22;
  event.currentTarget.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

function tiltCard(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse" || reducedMotion()) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const px = (event.clientX - rect.left) / rect.width - 0.5;
  const py = (event.clientY - rect.top) / rect.height - 0.5;
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  event.currentTarget.style.transform = `perspective(800px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg)`;
}

const faqs = [
  [
    "Can anyone read my message?",
    "Anyone who has the full link can try to reveal it. The server stores ciphertext only. The decryption key is the URL fragment and is not sent to Linkr. A password, if you set one, is also required. Linkr cannot stop a person you send the link to from reading it, forwarding it, or photographing it.",
  ],
  [
    "What happens after a message is revealed?",
    "The server deletes the ciphertext as part of that retrieval. A later request does not receive the payload.",
  ],
  [
    "Can I recover a destroyed message?",
    "No. Linkr does not keep the plaintext or the decryption key. The ciphertext is removed when the message is read, revoked, or expires.",
  ],
  [
    "What if the recipient never opens the link?",
    "It expires and becomes unreadable. The default is 24 hours. Merely receiving or previewing the link does not reveal it.",
  ],
  [
    "Can someone take a screenshot?",
    "Yes. Linkr cannot prevent screenshots, copies, forwarding, or a person remembering what they read.",
  ],
  [
    "Can I cancel a message?",
    "Yes, with the separate revocation link, and only if it has not been read. If you lose that link, Linkr cannot cancel the message for you.",
  ],
  [
    "Does Linkr store my encryption key?",
    "No. The key stays in the URL fragment. It is not included in the request the browser sends to the server.",
  ],
  [
    "Can someone forward my link?",
    "Yes. The first person who reveals the full link, and the password if there is one, receives the message. After that, the link is dead.",
  ],
  [
    "What happens if a network connection fails?",
    "If the connection drops after the server has deleted the ciphertext but before your browser receives it, the message is gone and cannot be fetched again. That is a limit of single-use retrieval.",
  ],
];

export function LinkrLanding() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [demoStart, setDemoStart] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const root = pageRef.current;
    if (!root || reducedMotion()) return;
    root.classList.add("linkr-motion");
    const nodes = root.querySelectorAll(".reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        }
      },
      { threshold: 0.18 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const move = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTilt({
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    });
  };

  return (
    <div
      className="linkr-page"
      id="top"
      ref={pageRef}
      onPointerMove={move}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      style={{ ["--gx" as string]: tilt.x, ["--gy" as string]: tilt.y }}
    >
      <div className="message-field" aria-hidden="true">
        <ul className="cipher-drift">
          {drift.map((token) => (
            <li key={token}>{token}</li>
          ))}
        </ul>
      </div>
      <div className="secret-glow" aria-hidden="true" />
      <SecretNav />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="message-ghost" aria-hidden="true">
              <span>One Message.</span>
              <span>One Link.</span>
              <span>One Read.</span>
              <span>Gone.</span>
            </p>
            <p className="eyebrow">The next dimension of private communication</p>
            <h1>
              One Message.
              <span>One Link.</span>
              <span>One Read.</span>
              <strong className="gone-line">Gone.</strong>
            </h1>
            <p className="lede">
              Share private messages through encrypted, single-use links designed to disappear after
              retrieval.
            </p>
            <div className="row-actions">
              <a
                className="btn-lime"
                href="/create"
                onPointerMove={magnet}
                onPointerLeave={(event) => {
                  event.currentTarget.style.transform = "";
                }}
              >
                Create a Secret →
              </a>
              <button
                type="button"
                className="btn-ghost"
                onPointerMove={magnet}
                onPointerLeave={(event) => {
                  event.currentTarget.style.transform = "";
                }}
                onClick={() => setDemoStart((value) => value + 1)}
              >
                Experience the Demo
              </button>
            </div>
          </div>
          <SpatialHero startToken={demoStart} />
        </section>

        <SecurityTrustBar />

        <section className="band reveal" id="features" aria-labelledby="feature-title">
          <div className="band-head">
            <h2 id="feature-title">Built for messages that should not linger.</h2>
            <p>Encryption, a single read, and a timer. The server stores ciphertext only.</p>
          </div>
          <div className="card-grid">
            {features.map((feature) => (
              <article
                key={feature.title}
                onPointerMove={tiltCard}
                onPointerLeave={(event) => {
                  event.currentTarget.style.transform = "";
                }}
              >
                <feature.icon />
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="band reveal" id="how" aria-labelledby="how-title">
          <h2 id="how-title">Three steps. Then it is gone.</h2>
          <ol className="steps">
            <li>
              <span>01</span>
              <h3>Write it</h3>
              <p>Type your private message.</p>
            </li>
            <li>
              <span>02</span>
              <h3>Share it</h3>
              <p>Generate and send your secure link.</p>
            </li>
            <li>
              <span>03</span>
              <h3>Watch it disappear</h3>
              <p>The recipient retrieves the message, and the link becomes unusable.</p>
            </li>
          </ol>
        </section>

        <section className="band reveal" id="security" aria-labelledby="security-title">
          <h2 id="security-title">The key never sits in storage.</h2>
          <div className="flow">
            <article>
              <h3>Sender browser</h3>
              <p>Creates the key, encrypts the text, and keeps the key in the link fragment.</p>
            </article>
            <span aria-hidden="true">→</span>
            <article>
              <h3>Encrypted storage</h3>
              <p>Holds ciphertext, a nonce, and an expiration. It cannot read the message.</p>
            </article>
            <span aria-hidden="true">→</span>
            <article>
              <h3>Recipient browser</h3>
              <p>Asks to reveal, receives the ciphertext once, and decrypts it locally.</p>
            </article>
          </div>
        </section>

        <section className="band reveal" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Straight answers.</h2>
          <div className="faq">
            {faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="closer reveal">
          <h2>Some things are meant to disappear.</h2>
          <p>Create your private message with Linkr.</p>
          <a
            className="btn-lime"
            href="/create"
            onPointerMove={magnet}
            onPointerLeave={(event) => {
              event.currentTarget.style.transform = "";
            }}
          >
            Create Your Secret
          </a>
        </section>
      </main>
    </div>
  );
}
