import { createFileRoute } from "@tanstack/react-router";
import { Copy, LockKeyhole } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { openMessage, verifierForLink } from "../../lib/secret-crypto";
import { getSecretStatus, postSecret } from "../../secret/client";
import { SoundToggle } from "../../secret/SoundToggle";
import { playTone } from "../../secret/sound";

export const Route = createFileRoute("/m/$id")({
  head: () => ({
    meta: [
      { title: "Secret message — Linkr" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ReadSecret,
});

type Phase = "loading" | "waiting" | "revealed" | "cleared" | "unavailable" | "failed";

function ReadSecret() {
  const { id } = Route.useParams();
  const [phase, setPhase] = useState<Phase>("loading");
  const [note, setNote] = useState("");
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const [salt, setSalt] = useState<string | null>(null);
  const [iterations, setIterations] = useState<number | null>(null);
  const [viewSeconds, setViewSeconds] = useState<number | null>(null);
  const [plaintext, setPlaintext] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const key = window.location.hash.slice(1);
    if (!key) {
      setPhase("unavailable");
      setNote(
        "This link has no decryption key. The key is the part after #, and Linkr never stores it.",
      );
      return;
    }
    getSecretStatus(id).then(({ data }) => {
      const state = String(data.state ?? "missing");
      if (state !== "available") {
        setPhase("unavailable");
        setNote(unavailableCopy(state));
        return;
      }
      setPasswordRequired(Boolean(data.passwordRequired));
      setSalt(typeof data.passwordSalt === "string" ? data.passwordSalt : null);
      setIterations(typeof data.kdfIterations === "number" ? data.kdfIterations : null);
      setViewSeconds(typeof data.viewSeconds === "number" ? data.viewSeconds : null);
      setPhase("waiting");
    });
  }, [id]);

  useEffect(() => {
    if (phase !== "revealed" || !viewSeconds) return;
    setSecondsLeft(viewSeconds);
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => {
        if (current === null) return current;
        if (current <= 1) {
          window.clearInterval(timer);
          setPlaintext("");
          setPhase("cleared");
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, viewSeconds]);

  const reveal = async () => {
    const key = window.location.hash.slice(1);
    setBusy(true);
    setNote("");
    try {
      const typedPassword = passwordRef.current?.value ?? password;
      let verifier: string | null = null;
      if (passwordRequired) {
        if (!salt || !iterations) {
          setNote("Password settings were missing, so the message was not opened.");
          return;
        }
        verifier = await verifierForLink(key, id, typedPassword, salt, iterations);
      }
      const result = await postSecret(`/api/messages/${id}`, "reveal", { verifier });
      if (!result.ok) {
        const state = String(result.data.state ?? result.data.error ?? "missing");
        if (state === "password") {
          setNote("That password did not match. The message is still available.");
          return;
        }
        if (state === "locked") {
          setNote("Too many password attempts. The message is still stored, but tries are paused.");
          return;
        }
        setPhase("unavailable");
        setNote(unavailableCopy(state));
        return;
      }
      const opened = await openMessage({
        key,
        messageId: id,
        ciphertext: String(result.data.ciphertext ?? ""),
        nonce: String(result.data.nonce ?? ""),
        ...(passwordRequired ? { password: typedPassword, salt, iterations } : {}),
      });
      setPlaintext(opened);
      setPassword("");
      setPhase("revealed");
      playTone("reveal");
    } catch {
      setPhase("failed");
      setNote(
        "The link was consumed, but this browser could not decrypt the payload. It cannot be retrieved again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="linkr-page read-page">
      <div className="read-bar">
        <a className="secret-logo" href="/">
          <LockKeyhole /> Linkr
        </a>
        <SoundToggle />
      </div>
      <main className="read-wrap">
        {phase === "loading" ? <p>Checking this link…</p> : null}
        {phase === "waiting" ? (
          <section className="vault" aria-labelledby="wait-title">
            <div className="vault-rings" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="vault-scan" aria-hidden="true" />
            <p className="eyebrow">One read remaining</p>
            <h1 id="wait-title">A message is waiting.</h1>
            <p>
              Revealing it permanently consumes this link. Opening the page did not destroy it. Link
              previews and scanners do not reveal it either.
            </p>
            {passwordRequired ? (
              <label>
                Password
                <input
                  ref={passwordRef}
                  type="password"
                  defaultValue=""
                  autoComplete="off"
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
            ) : null}
            {note ? <p className="form-error">{note}</p> : null}
            <button type="button" className="btn-lime" disabled={busy} onClick={reveal}>
              {busy ? "Opening…" : "Reveal Message"}
            </button>
          </section>
        ) : null}
        {phase === "revealed" ? (
          <section className="glass-panel" aria-labelledby="read-title">
            <h1 id="read-title">Revealed once.</h1>
            {secondsLeft !== null ? (
              <p className="hint">
                This screen clears in {secondsLeft}s. Copies you already made are not affected.
              </p>
            ) : null}
            <pre className="secret-text">{plaintext}</pre>
            <div className="row-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(plaintext);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                <Copy /> {copied ? "Copied" : "Copy message"}
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  setPlaintext("");
                  setPhase("cleared");
                  playTone("gone");
                }}
              >
                Clear message
              </button>
            </div>
          </section>
        ) : null}
        {phase === "cleared" ? <Destroyed /> : null}
        {phase === "unavailable" || phase === "failed" ? (
          <section className="glass-panel">
            <h1>
              {phase === "failed"
                ? "The payload could not be decrypted."
                : "This message is unavailable."}
            </h1>
            <p>{note}</p>
            <a className="btn-lime" href="/create">
              Create a secret
            </a>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function Destroyed() {
  return (
    <section className="destroyed" aria-labelledby="gone-title">
      <div className="particles" aria-hidden="true">
        {Array.from({ length: 16 }, (_, index) => (
          <span key={index} style={{ ["--i" as string]: index }} />
        ))}
      </div>
      <div className="vault-rings" aria-hidden="true">
        <span />
        <span />
      </div>
      <h1 id="gone-title">This message no longer exists on Linkr.</h1>
      <p>This link cannot be used to retrieve the message again.</p>
    </section>
  );
}

function unavailableCopy(state: string): string {
  if (state === "consumed")
    return "This message was already revealed. The link cannot be used again.";
  if (state === "expired") return "This message expired before it was read.";
  if (state === "revoked") return "The sender destroyed this message before it was read.";
  if (state === "locked")
    return "Too many password attempts. Try again later. The message was not revealed.";
  return "This link is not valid.";
}
