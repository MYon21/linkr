import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { sha256Hex } from "../../lib/secret-crypto";
import { postSecret } from "../../secret/client";

export const Route = createFileRoute("/revoke/$id")({
  head: () => ({
    meta: [
      { title: "Revoke a secret — Linkr" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: RevokeSecret,
});

function RevokeSecret() {
  const { id } = Route.useParams();
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const revoke = async () => {
    const token = window.location.hash.slice(1);
    if (!token) {
      setNote(
        "This page needs the revocation secret from the URL fragment. Linkr does not keep a copy.",
      );
      return;
    }
    setBusy(true);
    const tokenHash = await sha256Hex(token);
    const result = await postSecret(`/api/messages/${id}/revoke`, "revoke", { tokenHash });
    setBusy(false);
    if (result.ok) {
      setDone(true);
      setNote("The unread message was destroyed. The recipient link no longer works.");
      return;
    }
    const state = String(result.data.state ?? "missing");
    if (state === "consumed")
      setNote("The message was already revealed, so it can no longer be revoked.");
    else if (state === "expired") setNote("The message had already expired.");
    else if (state === "revoked") setNote("This message was already destroyed.");
    else if (state === "rejected") setNote("That revocation secret was not accepted.");
    else setNote("This revocation link is not valid.");
  };

  return (
    <div className="linkr-page read-page">
      <main className="read-wrap">
        <section className="glass-panel" aria-labelledby="revoke-title">
          <p className="eyebrow">Sender control</p>
          <h1 id="revoke-title">{done ? "Message destroyed." : "Destroy an unread message."}</h1>
          <p>
            This page never shows the recipient's decryption key. A lost revocation secret cannot be
            recovered by Linkr.
          </p>
          {note ? <p>{note}</p> : null}
          {done ? null : (
            <button type="button" className="btn-danger" disabled={busy} onClick={revoke}>
              {busy ? "Destroying…" : "Destroy unread message"}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
