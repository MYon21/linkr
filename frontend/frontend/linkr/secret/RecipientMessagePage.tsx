import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { peekSecret, revealSecret } from "@/lib/secrets.api";
import { accessTokenFor, openSecret, type SecretContent } from "./crypto";
import { DigitalDisintegration, type Origin } from "./DigitalDisintegration";
import { LockedMessageVault, MessageDestroyedPage, MessageUnavailablePage, PrivateMessageViewer } from "./RecipientScreens";
import { ID_PATTERN, KEY_PATTERN } from "./rules";
import { SecretShell } from "./SecretShell";
import { useReducedMotion } from "./useReducedMotion";

type Stage =
  | { k: "loading" }
  | { k: "locked"; kdfSalt: string | null; viewSeconds: number }
  | { k: "viewing"; content: SecretContent; deadline: number; totalMs: number }
  | { k: "destroying"; origin: Origin }
  | { k: "destroyed" }
  | { k: "unavailable"; why: "gone" | "badlink" | "busy" | "broken" };

export function RecipientMessagePage({ id }: { id: string }) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<Stage>({ k: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkKey = useRef("");
  const panel = useRef<HTMLElement>(null);

  // Opening the page only asks whether a message is waiting. It never retrieves it.
  useEffect(() => {
    let live = true;
    const key = window.location.hash.slice(1);
    if (!ID_PATTERN.test(id) || !KEY_PATTERN.test(key)) {
      setStage({ k: "unavailable", why: ID_PATTERN.test(id) ? "badlink" : "gone" });
      return;
    }
    linkKey.current = key;
    peekSecret({ id })
      .then((res) => {
        if (!live) return;
        if (res.status === "available") setStage({ k: "locked", kdfSalt: res.kdfSalt, viewSeconds: res.viewSeconds });
        else setStage({ k: "unavailable", why: res.status === "busy" ? "busy" : "gone" });
      })
      .catch(() => live && setStage({ k: "unavailable", why: "gone" }));
    return () => { live = false; };
  }, [id]);

  const onReveal = async (password: string | null) => {
    if (stage.k !== "locked" || busy) return;
    setBusy(true);
    setError(null);
    try {
      const accessToken = await accessTokenFor(id, linkKey.current, password, stage.kdfSalt);
      const res = await revealSecret({ id, accessToken });
      if (res.status === "denied") {
        setError(stage.kdfSalt ? "That password isn't right. The message has not been used up." : "This link doesn't match the message. Check that you opened the complete link.");
        return;
      }
      if (res.status !== "ok") {
        setStage({ k: "unavailable", why: res.status === "busy" ? "busy" : "gone" });
        return;
      }
      // The stored copy is already deleted. Drop the key from the address bar so a refresh restores nothing.
      window.history.replaceState(null, "", window.location.pathname);
      try {
        const content = await openSecret({ id, linkKey: linkKey.current, password, kdfSalt: stage.kdfSalt, ciphertext: res.ciphertext, iv: res.iv });
        const totalMs = res.viewSeconds * 1000;
        // The reading clock starts only now, after a successful decrypt.
        setStage({ k: "viewing", content, deadline: Date.now() + totalMs, totalMs });
      } catch {
        setStage({ k: "unavailable", why: "broken" });
      } finally {
        linkKey.current = "";
      }
    } catch {
      setError("Something went wrong before the message was opened. It has not been used up. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // Replacing the stage drops the decrypted text at once; the animation is decoration that follows.
  const destroy = useCallback(() => {
    const rect = panel.current?.getBoundingClientRect();
    setStage((s) => {
      if (s.k !== "viewing") return s;
      if (reduced || !rect) return { k: "destroyed" };
      return { k: "destroying", origin: { x: rect.left, y: rect.top, width: rect.width, height: rect.height } };
    });
  }, [reduced]);

  const finish = useCallback(() => setStage((s) => (s.k === "destroying" ? { k: "destroyed" } : s)), []);
  useEffect(() => {
    if (stage.k !== "destroying") return;
    const id = window.setTimeout(finish, 3400);
    return () => window.clearTimeout(id);
  }, [stage.k, finish]);

  const danger = stage.k === "destroying" || stage.k === "destroyed";
  return (
    <SecretShell tone={danger ? "danger" : "default"}>
      {stage.k !== "destroying" && <div className="ls-portal" aria-hidden="true"><i /><i /><i /></div>}
      {stage.k === "loading" && <p className="ls-loading" role="status"><LoaderCircle className="ls-spin" /> Checking this link…</p>}
      {stage.k === "locked" && <LockedMessageVault hasPassword={stage.kdfSalt !== null} viewSeconds={stage.viewSeconds} busy={busy} error={error} onReveal={onReveal} />}
      {stage.k === "viewing" && <PrivateMessageViewer ref={panel} content={stage.content} deadline={stage.deadline} totalMs={stage.totalMs} onDestroy={destroy} />}
      {stage.k === "destroying" && (
        <>
          <p className="ls-loading is-danger" role="status">DESTROYING…</p>
          <DigitalDisintegration origin={stage.origin} onDone={finish} />
        </>
      )}
      {stage.k === "destroyed" && <MessageDestroyedPage />}
      {stage.k === "unavailable" && <MessageUnavailablePage why={stage.why} />}
    </SecretShell>
  );
}
