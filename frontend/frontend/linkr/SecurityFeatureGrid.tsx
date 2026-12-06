import { ChevronDown, Link2, ShieldCheck, Timer } from "lucide-react";
import { useState } from "react";
import { FragmentsIcon } from "./icons";

const FEATURES = [
  { id: "encryption", tone: "lime", icon: ShieldCheck, title: "CLIENT-SIDE ENCRYPTION", text: "Your message is encrypted before being sent to storage.", more: "The design: your browser locks the message with AES-256-GCM, and the key travels only inside the link you share, never to storage." },
  { id: "single", tone: "uv", icon: Link2, title: "SINGLE-USE LINKS", text: "Designed to allow only one successful retrieval.", more: "The first intentional reveal consumes the link. Anyone holding the link could be that first reader, so send it carefully." },
  { id: "expiry", tone: "uv", icon: Timer, title: "AUTOMATIC EXPIRATION", text: "Control how long your secret remains available.", more: "Pick 5 minutes, 1 hour or 24 hours. An unopened secret stops being retrievable when its time runs out." },
  { id: "destruction", tone: "lime", icon: FragmentsIcon, title: "MESSAGE DESTRUCTION", text: "Retrieved messages cannot be retrieved again through the same link.", more: "After retrieval the link returns nothing. Linkr cannot stop a reader from taking a screenshot or copying what they saw." },
] as const;

export function SecurityFeatureGrid() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="lk-grid">
      {FEATURES.map(({ id, tone, icon: Icon, title, text, more }) => {
        const isOpen = open === id;
        return (
          <button type="button" key={id} className={`lk-feature lk-glass is-${tone} ${isOpen ? "is-open" : ""}`} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : id)}>
            <Icon className="lk-feature-icon" />
            <span className="lk-feature-copy">
              <strong>{title}</strong>
              <span>{text}</span>
              {isOpen && <span className="lk-feature-more">{more}</span>}
            </span>
            <ChevronDown className="lk-feature-chevron" />
          </button>
        );
      })}
    </div>
  );
}
