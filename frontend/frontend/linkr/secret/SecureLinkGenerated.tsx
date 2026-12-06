import { Check, Copy, Hourglass, Link2, Plus, QrCode, Share2, Timer, Undo2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { revokeSecret } from "@/lib/secrets.api";
import type { CreatedSecret } from "./SecretMessageComposer";
import { describeSeconds } from "./rules";

/** Shown once, straight after creation. The link exists only on this screen: Linkr cannot show it again. */
export function SecureLinkGenerated({ secret, onAnother }: { secret: CreatedSecret; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [revoked, setRevoked] = useState<"no" | "working" | "yes" | "late">("no");

  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret.link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      document.getElementById("ls-link")?.focus();
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "A secret message for you", text: "I sent you a private message on Linkr. It can be opened once.", url: secret.link });
    } catch { /* the sender closed the share sheet */ }
  };
  const cancel = async () => {
    if (!secret.revokeToken) return;
    setRevoked("working");
    const res = await revokeSecret({ id: secret.id, revokeToken: secret.revokeToken }).catch(() => ({ ok: false }));
    setRevoked(res.ok ? "yes" : "late");
  };

  const dead = revoked === "yes" || revoked === "late";
  const expires = new Date(secret.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  return (
    <section className="ls-ready lk-glass" aria-labelledby="ls-ready-title">
      <span className="ls-badge"><Check /> ENCRYPTED &amp; STORED</span>
      <h1 id="ls-ready-title" className="ls-title">YOUR SECRET IS <em>READY.</em></h1>
      <p className="ls-sub">Send this link to the one person it's for. It works for a single reveal.</p>

      <div className={`ls-linkbox ${dead ? "is-dead" : ""}`}>
        <Link2 />
        <label className="sr-only" htmlFor="ls-link">Secure link</label>
        <input id="ls-link" readOnly value={secret.link} onFocus={(e) => e.currentTarget.select()} />
      </div>
      {!dead && (
        <div className="ls-actions">
          <Button variant="brand" size="lg" onClick={copy}>{copied ? <><Check /> COPIED</> : <><Copy /> COPY SECURE LINK</>}</Button>
          {canShare && <Button variant="quiet" size="lg" onClick={share}><Share2 /> SHARE</Button>}
          <Button variant="quiet" size="lg" aria-expanded={qr} onClick={() => setQr((v) => !v)}><QrCode /> {qr ? "HIDE QR" : "QR CODE"}</Button>
        </div>
      )}
      {qr && !dead && (
        <div className="ls-qr">
          <QRCodeSVG value={secret.link} size={176} marginSize={2} title="QR code for the secure link" />
          <p className="ls-hint">Made on this device. Scanning opens the reveal screen; it does not read the message.</p>
        </div>
      )}

      <ul className="ls-meta">
        <li><Hourglass /><div><strong>Unread link expires</strong><span>{expires} ({describeSeconds(secret.ttlSeconds)})</span></div></li>
        <li><Timer /><div><strong>Reading time</strong><span>{describeSeconds(secret.viewSeconds)} after reveal</span></div></li>
        <li><Link2 /><div><strong>Single-use</strong><span>One reveal, then the link is empty{secret.hasPassword ? ". Password required" : ""}</span></div></li>
      </ul>
      {secret.hasPassword && <p className="ls-hint">Remember to send the password through a different channel than the link.</p>}
      {secret.browserOnly && <p className="ls-hint">The server did not keep this secret. It can be opened in this browser only.</p>}
      <p className="ls-hint">Keep this screen open if you may want to cancel: the link and the cancel control are not saved anywhere and cannot be shown again.</p>

      {revoked === "yes" && <p className="ls-error" role="status">Link cancelled. The message was removed before anyone read it.</p>}
      {revoked === "late" && <p className="ls-error" role="status">Nothing left to cancel: the message was already read or has expired.</p>}

      <div className="ls-actions ls-actions-end">
        {secret.revokeToken && !dead && (
          <Button variant="quiet" className="is-danger" disabled={revoked === "working"} onClick={cancel}><Undo2 /> CANCEL THIS LINK</Button>
        )}
        <Button variant="quiet" onClick={onAnother}><Plus /> CREATE ANOTHER SECRET</Button>
      </div>
    </section>
  );
}
