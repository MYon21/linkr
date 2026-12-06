import { Link } from "@tanstack/react-router";
import { ArrowRight, Eye, Home, LinkIcon, LoaderCircle, LockKeyhole, LockKeyholeOpen, ShieldAlert, Trash2, Volume2, VolumeX } from "lucide-react";
import { forwardRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FragmentsIcon } from "../icons";
import type { SecretContent } from "./crypto";
import { MessageCountdown } from "./MessageCountdown";
import { describeSeconds, PASSWORD_MAX } from "./rules";

export function LockedMessageVault({ hasPassword, viewSeconds, busy, error, onReveal }: { hasPassword: boolean; viewSeconds: number; busy: boolean; error: string | null; onReveal: (password: string | null) => void }) {
  const [password, setPassword] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && (!hasPassword || password !== "")) onReveal(hasPassword ? password : null);
  };
  return (
    <form className="ls-vault lk-glass" onSubmit={submit}>
      <span className="ls-lock is-big" aria-hidden="true"><i /><i /><LockKeyhole /></span>
      <h1 className="ls-title">YOU HAVE A <em>SECRET MESSAGE.</em></h1>
      <p className="ls-sub">This message can only be retrieved once. When you reveal it, your reading countdown will begin.</p>
      <p className="ls-readtime">READING TIME <strong>{describeSeconds(viewSeconds)}</strong></p>
      {hasPassword && (
        <div className="ls-field">
          <label htmlFor="ls-unlock">PASSWORD</label>
          <input id="ls-unlock" className="ls-input" type="password" autoComplete="off" value={password} maxLength={PASSWORD_MAX} placeholder="Ask the sender for it" onChange={(e) => setPassword(e.target.value)} />
          <p className="ls-hint">The message is only used up when the password is right. After 10 wrong tries it is destroyed.</p>
        </div>
      )}
      {error && <p className="ls-error" role="alert">{error}</p>}
      <Button type="submit" variant="brand" size="lg" className="ls-cta" disabled={busy || (hasPassword && password === "")}>
        {busy ? <><LoaderCircle className="ls-spin" /> OPENING…</> : <><Eye /> REVEAL PRIVATE MESSAGE</>}
      </Button>
      <p className="ls-hint">Nothing is read until you press the button. Be ready: the same link will not work a second time.</p>
    </form>
  );
}

type ViewerProps = { content: SecretContent; deadline: number; totalMs: number; onDestroy: () => void };

export const PrivateMessageViewer = forwardRef<HTMLElement, ViewerProps>(function PrivateMessageViewer({ content, deadline, totalMs, onDestroy }, ref) {
  const [audio, setAudio] = useState<AudioContext | null>(null);
  const toggleSound = () => {
    if (audio) { void audio.close(); setAudio(null); }
    else setAudio(new AudioContext());
  };
  return (
    <section ref={ref} className="ls-viewer lk-glass" aria-labelledby="ls-viewer-title">
      <div className="ls-viewer-head">
        <div>
          <span className="ls-badge"><LockKeyholeOpen /> LINK CONSUMED</span>
          <h1 id="ls-viewer-title" className="ls-title">FOR YOUR <em>EYES ONLY.</em></h1>
        </div>
        <MessageCountdown deadline={deadline} totalMs={totalMs} audio={audio} onExpire={onDestroy} />
      </div>
      <dl className="ls-envelope">
        <div><dt>FROM</dt><dd data-testid="secret-from">{content.from || "Anonymous"}</dd></div>
        <div><dt>TO</dt><dd data-testid="secret-to">{content.to || "Not specified"}</dd></div>
        {content.subject && <div className="is-wide"><dt>SUBJECT</dt><dd data-testid="secret-subject">{content.subject}</dd></div>}
      </dl>
      <h2 className="ls-label">PRIVATE MESSAGE</h2>
      <p className="ls-message" data-testid="secret-message">{content.message}</p>
      <div className="ls-actions ls-actions-end">
        <Button variant="quiet" aria-pressed={audio !== null} onClick={toggleSound}>{audio ? <Volume2 /> : <VolumeX />} {audio ? "SOUND ON" : "SOUND OFF"}</Button>
        <Button variant="quiet" className="is-danger" onClick={onDestroy}><Trash2 /> DESTROY MESSAGE NOW</Button>
      </div>
      <p className="ls-hint">Names are labels the sender chose and are not verified. This message is already gone from Linkr; when the timer ends it leaves this screen too. Linkr cannot stop screenshots or copies.</p>
    </section>
  );
});

function EndActions() {
  return (
    <div className="ls-actions ls-actions-center">
      <Button asChild variant="brand" size="lg"><Link to="/create">CREATE YOUR OWN SECRET <ArrowRight /></Link></Button>
      <Button asChild variant="quiet" size="lg"><Link to="/"><Home /> RETURN HOME</Link></Button>
    </div>
  );
}

export function MessageDestroyedPage() {
  return (
    <section className="ls-end is-destroyed lk-glass is-uv" aria-live="polite" aria-labelledby="ls-end-title">
      <span className="ls-end-icon" aria-hidden="true"><FragmentsIcon /></span>
      <h1 id="ls-end-title" className="ls-title is-danger">MESSAGE DESTROYED.</h1>
      <p className="ls-tagline">ONE MESSAGE. ONE LINK. ONE READ. <em>GONE.</em></p>
      <p className="ls-sub">This message can no longer be retrieved through LINKR.</p>
      <span className="ls-badge is-danger"><LinkIcon /> LINK CONSUMED · NOTHING LEFT TO OPEN</span>
      <p className="ls-hint">Destruction removes access through Linkr. It cannot undo a screenshot or a copy someone already made.</p>
      <EndActions />
    </section>
  );
}

const UNAVAILABLE = {
  gone: ["THIS MESSAGE IS UNAVAILABLE.", "It may have already been read, expired, or been cancelled by its sender. There is nothing left to show."],
  badlink: ["THIS LINK IS INCOMPLETE.", "Part of the link is missing, so the message cannot be unlocked. Ask the sender to share the full link again. Nothing was used up."],
  busy: ["TOO MANY ATTEMPTS.", "Please wait a few minutes and open the link again. Nothing was used up."],
  broken: ["THIS MESSAGE COULD NOT BE OPENED.", "The message was retrieved but could not be unlocked on this device, and the link is now used up. Ask the sender to send it again."],
} as const;

export function MessageUnavailablePage({ why }: { why: keyof typeof UNAVAILABLE }) {
  const [title, text] = UNAVAILABLE[why];
  return (
    <section className="ls-end lk-glass is-uv" aria-live="polite" aria-labelledby="ls-end-title">
      <span className="ls-end-icon is-still" aria-hidden="true"><ShieldAlert /></span>
      <h1 id="ls-end-title" className="ls-title">{title}</h1>
      <p className="ls-sub">{text}</p>
      <EndActions />
    </section>
  );
}
