import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, QrCode, Share2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import QRCode from "qrcode";
import { MAX_PLAINTEXT, MIN_PASSWORD, sealMessage } from "../lib/secret-crypto";
import { postSecret } from "../secret/client";
import { SecretNav } from "../secret/SecretNav";
import { playTone } from "../secret/sound";

const presets = [
  { label: "5 minutes", seconds: 300 },
  { label: "15 minutes", seconds: 900 },
  { label: "30 minutes", seconds: 1_800 },
  { label: "1 hour", seconds: 3_600 },
  { label: "6 hours", seconds: 21_600 },
  { label: "24 hours", seconds: 86_400 },
  { label: "3 days", seconds: 259_200 },
  { label: "7 days", seconds: 604_800 },
  { label: "Custom", seconds: 0 },
] as const;

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Create a secret — Linkr" },
      {
        name: "description",
        content: "Write a private message and generate a single-use encrypted link.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CreateSecret,
});

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = total % 60;
  const clock = `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  return days > 0 ? `${days}d ${clock}` : clock;
}

function ExpiryCountdown({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = expiresAt - now;
  return (
    <p className="ttl-readout" role="timer" aria-live="off">
      {left > 0
        ? `Readable for ${formatRemaining(left)}`
        : "This link has reached its expiration time."}
    </p>
  );
}

function SealStatus({ phase }: { phase: "idle" | "sealing" | "uploading" }) {
  return (
    <div className={`seal-meter ${phase}`} role="status">
      <p>{phase === "uploading" ? "Uploading ciphertext." : "Encrypting in this browser."}</p>
      <p className="hint">The decryption key stays on this page. It is not part of the upload.</p>
      <div className="seal-track" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function CreateSecret() {
  const messageId = useId();
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const passwordOnRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [preset, setPreset] = useState(86_400);
  const [customMinutes, setCustomMinutes] = useState(60);
  const [viewSeconds, setViewSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "sealing" | "uploading">("idle");
  const [error, setError] = useState("");
  const [secureLink, setSecureLink] = useState("");
  const [revokeLink, setRevokeLink] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [copied, setCopied] = useState("");
  const [qr, setQr] = useState("");
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    document.documentElement.dataset["linkrReady"] = "1";
  }, []);

  useEffect(() => {
    if (!showQr || !secureLink) return;
    let cancel = false;
    QRCode.toDataURL(secureLink, {
      margin: 1,
      width: 196,
      errorCorrectionLevel: "M",
      color: { dark: "#07110a", light: "#d7ff62" },
    })
      .then((url) => {
        if (!cancel) setQr(url);
      })
      .catch(() => {
        if (!cancel) setError("The QR code could not be drawn in this browser.");
      });
    return () => {
      cancel = true;
    };
  }, [showQr, secureLink]);

  const ttl = preset === 0 ? Math.min(10_080, Math.max(1, customMinutes)) * 60 : preset;

  const generate = async () => {
    const text = messageRef.current?.value ?? message;
    const secret = passwordRef.current?.value ?? password;
    const passwordOn = passwordOnRef.current?.checked ?? usePassword;
    if (text !== message) setMessage(text);
    if (secret !== password) setPassword(secret);
    if (passwordOn !== usePassword) setUsePassword(passwordOn);
    setError("");
    if (!text.trim()) {
      setError("Write a message first.");
      return;
    }
    if (passwordOn && secret.trim().length < MIN_PASSWORD) {
      setError(
        `Use a password of at least ${MIN_PASSWORD} characters, or leave password protection off.`,
      );
      return;
    }
    setBusy(true);
    setPhase("sealing");
    try {
      const sealed = await sealMessage(text, passwordOn ? secret : undefined);
      setPhase("uploading");
      const result = await postSecret("/api/messages", "create", {
        id: sealed.id,
        ciphertext: sealed.ciphertext,
        nonce: sealed.nonce,
        expiresInSeconds: ttl,
        revokeHash: sealed.revokeHash,
        passwordSalt: sealed.passwordSalt,
        passwordVerifier: sealed.passwordVerifier,
        kdfIterations: sealed.kdfIterations,
        viewSeconds: viewSeconds || null,
      });
      if (!result.ok) {
        setError(
          result.status === 429
            ? "Too many links were created from this network. Wait and try again."
            : "The link could not be created.",
        );
        return;
      }
      const origin = window.location.origin;
      setSecureLink(`${origin}/m/${sealed.id}#${sealed.key}`);
      setRevokeLink(`${origin}/revoke/${sealed.id}#${sealed.revokeToken}`);
      setExpiresAt(Number(result.data.expiresAt ?? 0));
      setMessage("");
      setPassword("");
      playTone("seal");
    } catch {
      setError("Encryption failed in this browser.");
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      playTone("tick");
    } catch {
      setCopied("");
      setError("Clipboard access was blocked. Select the link and copy it yourself.");
    }
  };

  return (
    <div className="linkr-page">
      <SecretNav />
      <main className="composer-wrap">
        {secureLink ? (
          <section className="glass-panel" aria-labelledby="ready-title">
            <p className="eyebrow">Encrypted and waiting</p>
            <h1 id="ready-title">Your link can be read once.</h1>
            <p>
              Copy it now. Refreshing this page removes it from this browser. Linkr cannot show the
              decryption key again.
              {expiresAt ? ` It expires ${new Date(expiresAt).toLocaleString()}.` : ""}
            </p>
            {expiresAt ? <ExpiryCountdown expiresAt={expiresAt} /> : null}
            <label htmlFor="secure-link">Secure link</label>
            <input id="secure-link" readOnly value={secureLink} />
            <div className="row-actions">
              <button type="button" className="btn-lime" onClick={() => copy(secureLink, "link")}>
                {copied === "link" ? <Check /> : <Copy />}{" "}
                {copied === "link" ? "Copied" : "Copy secure link"}
              </button>
              {typeof navigator !== "undefined" && "share" in navigator ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    navigator.share({ title: "Linkr", url: secureLink }).catch(() => undefined)
                  }
                >
                  <Share2 /> Share
                </button>
              ) : null}
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowQr((value) => !value)}
              >
                <QrCode /> {showQr ? "Hide QR" : "Show QR"}
              </button>
            </div>
            {showQr && qr ? (
              <img
                className="qr"
                src={qr}
                alt="QR code of the secure link, generated in this browser"
              />
            ) : null}
            <p className="hint">
              Send the password, if you set one, through a different channel than this link.
            </p>
            <label htmlFor="revoke-link">Revocation link, for you only</label>
            <input id="revoke-link" readOnly value={revokeLink} />
            <button type="button" className="btn-ghost" onClick={() => copy(revokeLink, "revoke")}>
              {copied === "revoke" ? <Check /> : <Copy />}{" "}
              {copied === "revoke" ? "Copied" : "Copy revocation link"}
            </button>
            <p className="hint">
              If you lose this revocation link, Linkr cannot cancel the message. It does not contain
              the recipient's decryption key.
            </p>
            <a className="btn-lime" href="/create">
              Create another
            </a>
          </section>
        ) : (
          <section className="glass-panel" aria-labelledby="compose-title">
            <p className="eyebrow">No account required</p>
            <h1 id="compose-title">Write it. Encrypt it here. Send one link.</h1>
            <p>
              The message is encrypted in this browser before it is uploaded. Linkr stores
              ciphertext, not the readable text, and not the decryption key.
            </p>
            <label htmlFor={messageId}>Private message</label>
            <textarea
              id={messageId}
              ref={messageRef}
              defaultValue=""
              maxLength={MAX_PLAINTEXT}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Write something that should disappear."
              autoComplete="off"
            />
            <div className="composer-meta">
              <span>
                {message.length} / {MAX_PLAINTEXT}
              </span>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={async () => {
                    try {
                      const pasted = await navigator.clipboard.readText();
                      const next = `${messageRef.current?.value ?? ""}${pasted}`.slice(0, MAX_PLAINTEXT);
                      if (messageRef.current) messageRef.current.value = next;
                      setMessage(next);
                    } catch {
                      setError("Clipboard reading was blocked. Paste with the keyboard instead.");
                    }
                  }}
                >
                  Paste
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    if (messageRef.current) messageRef.current.value = "";
                    setMessage("");
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
            <fieldset>
              <legend>Expiration</legend>
              <div className="choice-grid">
                {presets.map((item) => (
                  <label key={item.label}>
                    <input
                      type="radio"
                      name="ttl"
                      checked={preset === item.seconds}
                      onChange={() => setPreset(item.seconds)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
              {preset === 0 ? (
                <label>
                  Custom minutes
                  <input
                    type="number"
                    min={1}
                    max={10080}
                    value={customMinutes}
                    onChange={(event) => setCustomMinutes(Number(event.target.value))}
                  />
                </label>
              ) : null}
            </fieldset>
            <fieldset>
              <legend>Password protection</legend>
              <label>
                <input
                  ref={passwordOnRef}
                  type="checkbox"
                  onChange={(event) => setUsePassword(event.target.checked)}
                />
                Require a password before the link can be consumed
              </label>
              <label>
                Password
                <input
                  ref={passwordRef}
                  type="password"
                  defaultValue=""
                  autoComplete="off"
                  minLength={MIN_PASSWORD}
                  maxLength={128}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <p className="hint">Leave the box unchecked to send the link without a password.</p>
            </fieldset>
            <details>
              <summary>Advanced security options</summary>
              <label>
                Clear the revealed message from the recipient's screen
                <select
                  value={viewSeconds}
                  onChange={(event) => setViewSeconds(Number(event.target.value))}
                >
                  <option value={0}>Do not auto-clear</option>
                  <option value={30}>After 30 seconds</option>
                  <option value={60}>After 1 minute</option>
                  <option value={300}>After 5 minutes</option>
                </select>
              </label>
              <p className="hint">
                This only clears the on-screen text. It does not delete screenshots, copies, or the
                recipient's memory.
              </p>
            </details>
            {error ? <p className="form-error">{error}</p> : null}
            {busy ? <SealStatus phase={phase} /> : null}
            <button id="generate-secret" type="button" className="btn-lime" disabled={busy} onClick={generate}>
              {busy ? "Encrypting…" : "Generate Secure Link"}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
