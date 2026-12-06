import { ArrowRight, Check, ClipboardPaste, Eraser, Info, KeyRound, Link2, LoaderCircle, ShieldCheck, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { readComposerPrefs, writeComposerPrefs } from "@/lib/local-prefs";
import { createSecret } from "@/lib/secrets.api";
import { sealSecret } from "./crypto";
import { LinkExpirationSelector, SelfDestructTimerSelector } from "./DurationSelectors";
import { isValidTtl, isValidView, LABEL_MAX, MESSAGE_MAX, PASSWORD_MAX, PASSWORD_MIN, SUBJECT_MAX, TTL_DEFAULT, VIEW_DEFAULT } from "./rules";

export type CreatedSecret = {
  id: string;
  link: string;
  expiresAt: string;
  ttlSeconds: number;
  viewSeconds: number;
  hasPassword: boolean;
  revokeToken: string | null;
  browserOnly: boolean;
};

function SenderRecipientFields({ from, to, setFrom, setTo }: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void }) {
  return (
    <div className="ls-pair">
      <div className="ls-field">
        <label htmlFor="ls-from">FROM <span>optional</span></label>
        <input id="ls-from" className="ls-input" value={from} maxLength={LABEL_MAX} autoComplete="off" placeholder="Anonymous" onChange={(e) => setFrom(e.target.value)} />
      </div>
      <div className="ls-field">
        <label htmlFor="ls-to">TO <span>optional</span></label>
        <input id="ls-to" className="ls-input" value={to} maxLength={LABEL_MAX} autoComplete="off" placeholder="Who it's for" onChange={(e) => setTo(e.target.value)} />
      </div>
      <p className="ls-hint">Names are just labels shown with the message. They are not checked and do not control who can open the link.</p>
    </div>
  );
}

function PasswordProtection({ on, setOn, password, setPassword }: { on: boolean; setOn: (v: boolean) => void; password: string; setPassword: (v: string) => void }) {
  return (
    <div className="ls-toggle-block">
      <label className="ls-toggle">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
        <span className="ls-box">{on && <Check />}</span>
        <KeyRound /> Password protection
      </label>
      {on && (
        <div className="ls-field">
          <label className="sr-only" htmlFor="ls-password">Password</label>
          <input id="ls-password" className="ls-input" type="password" autoComplete="new-password" value={password} minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} placeholder={`At least ${PASSWORD_MIN} characters`} onChange={(e) => setPassword(e.target.value)} />
          <p className="ls-hint">Send the password separately from the link. Linkr never sees it and cannot recover it.</p>
        </div>
      )}
    </div>
  );
}

/** The real composer: everything typed here is encrypted in this browser before anything is sent. */
export function SecretMessageComposer({ onCreated }: { onCreated: (secret: CreatedSecret) => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [ttl, setTtl] = useState<number>(TTL_DEFAULT);
  const [view, setView] = useState<number>(VIEW_DEFAULT);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [revocable, setRevocable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const skipPrefsWrite = useRef(true);

  useEffect(() => {
    const saved = readComposerPrefs();
    if (saved.ttlSeconds !== undefined) setTtl(saved.ttlSeconds);
    if (saved.viewSeconds !== undefined) setView(saved.viewSeconds);
    if (saved.revocable !== undefined) setRevocable(saved.revocable);
  }, []);

  useEffect(() => {
    if (skipPrefsWrite.current) {
      skipPrefsWrite.current = false;
      return;
    }
    writeComposerPrefs({ ttlSeconds: ttl, viewSeconds: view, revocable });
  }, [ttl, view, revocable]);

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setMessage((m) => (m + text).slice(0, MESSAGE_MAX));
      setNote(null);
    } catch {
      setNote("Your browser blocked the paste button. Tap in the box and paste as usual.");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem =
      message.trim() === "" ? "Write a message first." :
      message.length > MESSAGE_MAX ? `Keep the message under ${MESSAGE_MAX.toLocaleString()} characters.` :
      !isValidTtl(ttl) ? "Choose a link expiration between 5 minutes and 7 days." :
      !isValidView(view) ? "Choose a reading time between 5 seconds and 10 minutes." :
      usePassword && password.length < PASSWORD_MIN ? `Use a password of at least ${PASSWORD_MIN} characters, or turn password protection off.` :
      null;
    if (problem) { setError(problem); return; }
    setError(null);
    setBusy(true);
    try {
      const sealed = await sealSecret({ from: from.trim(), to: to.trim(), subject: subject.trim(), message }, { password: usePassword ? password : null, revocable });
      const res = await createSecret({ id: sealed.id, ciphertext: sealed.ciphertext, iv: sealed.iv, kdfSalt: sealed.kdfSalt, accessHash: sealed.accessHash, revokeHash: sealed.revokeHash, viewSeconds: view, ttlSeconds: ttl });
      if (!res.ok) {
        setError(res.reason === "busy" ? "Too many links were created from here just now. Wait a few minutes and try again." : "The link could not be created. Your message is still here. Please try again.");
        return;
      }
      onCreated({ id: sealed.id, link: `${window.location.origin}/s/${sealed.id}#${sealed.linkKey}`, expiresAt: res.expiresAt, ttlSeconds: ttl, viewSeconds: view, hasPassword: usePassword, revokeToken: sealed.revokeToken, browserOnly: res.persistence === "browser" });
    } catch {
      setError("The link could not be created. Your message is still here. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`ls-composer lk-glass ${busy ? "is-busy" : ""}`} onSubmit={submit} noValidate>
      <div className="ls-col">
        <SenderRecipientFields from={from} to={to} setFrom={setFrom} setTo={setTo} />
        <div className="ls-field">
          <label htmlFor="ls-subject">SUBJECT <span>optional</span></label>
          <input id="ls-subject" className="ls-input" value={subject} maxLength={SUBJECT_MAX} autoComplete="off" placeholder="What it's about" onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div className="ls-field ls-message-field">
          <div className="ls-label-row">
            <label htmlFor="ls-message">PRIVATE MESSAGE</label>
            <span className="ls-tools">
              <button type="button" onClick={paste}><ClipboardPaste /> Paste</button>
              <button type="button" onClick={() => { setMessage(""); setNote(null); }} disabled={message === ""}><Eraser /> Clear</button>
            </span>
          </div>
          <textarea id="ls-message" className="ls-input ls-textarea" value={message} maxLength={MESSAGE_MAX} rows={9} placeholder="Type or paste your private message. Line breaks and emoji are kept." onChange={(e) => setMessage(e.target.value)} />
          <div className="ls-label-row">
            <span className="ls-hint">{note ?? "Shown to the reader as plain text."}</span>
            <span className={`ls-counter ${message.length >= MESSAGE_MAX ? "is-full" : ""}`} aria-live="polite">{message.length.toLocaleString()} / {MESSAGE_MAX.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="ls-col">
        <LinkExpirationSelector value={ttl} onChange={setTtl} />
        <SelfDestructTimerSelector value={view} onChange={setView} />
        <fieldset className="ls-field ls-privacy">
          <legend>MESSAGE PRIVACY</legend>
          <p className="ls-locked"><Link2 /> Single-use access <em>Always on</em></p>
          <PasswordProtection on={usePassword} setOn={setUsePassword} password={password} setPassword={setPassword} />
          <label className="ls-toggle">
            <input type="checkbox" checked={revocable} onChange={(e) => setRevocable(e.target.checked)} />
            <span className="ls-box">{revocable && <Check />}</span>
            <Undo2 /> Let me cancel the link before it's read
          </label>
        </fieldset>
        <ul className="ls-facts">
          <li><ShieldCheck /> Encrypted in this browser. Linkr stores only scrambled text; the key stays in the link.</li>
          <li><Info /> Anyone with the link{usePassword ? " and password" : ""} can be the one reader. Linkr can't prevent screenshots or copies.</li>
        </ul>
        {error && <p className="ls-error" role="alert">{error}</p>}
        <Button type="submit" variant="brand" size="lg" className="ls-cta" disabled={busy}>
          {busy ? <><LoaderCircle className="ls-spin" /> ENCRYPTING…</> : <>GENERATE SECURE LINK <ArrowRight /></>}
        </Button>
      </div>
    </form>
  );
}
