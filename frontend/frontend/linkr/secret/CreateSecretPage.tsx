import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { SecretMessageComposer, type CreatedSecret } from "./SecretMessageComposer";
import { SecretShell } from "./SecretShell";
import { SecureLinkGenerated } from "./SecureLinkGenerated";

export function CreateSecretPage() {
  const [created, setCreated] = useState<CreatedSecret | null>(null);
  const [round, setRound] = useState(0);
  return (
    <SecretShell>
      <div className="ls-portal" aria-hidden="true"><i /><i /><i /></div>
      {created ? (
        <SecureLinkGenerated key={created.id} secret={created} onAnother={() => { setCreated(null); setRound((r) => r + 1); }} />
      ) : (
        <>
          <header className="ls-head">
            <span className="ls-lock" aria-hidden="true"><i /><i /><LockKeyhole /></span>
            <h1 className="ls-title">SOME THINGS ARE MEANT TO <em>DISAPPEAR.</em></h1>
            <p className="ls-sub">Create a private message, share your secure link and decide when it disappears.</p>
          </header>
          {/* Remounting on each round guarantees a cleared composer after a link is made. */}
          <SecretMessageComposer key={round} onCreated={setCreated} />
        </>
      )}
    </SecretShell>
  );
}
