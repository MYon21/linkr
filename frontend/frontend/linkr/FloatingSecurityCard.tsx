import { X, type LucideIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { Button } from "@/components/ui/button";

export type SecurityCard = {
  id: string;
  title: string;
  summary: string;
  detail: string;
  tone: "lime" | "uv";
  slot: "tl" | "tr" | "bl" | "br";
  icon: LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;
};

type Props = { card: SecurityCard; open: boolean; onToggle: (id: string | null) => void };

export function FloatingSecurityCard({ card, open, onToggle }: Props) {
  const Icon = card.icon;
  return (
    <div
      className={`lk-fcard lk-glass is-${card.tone} slot-${card.slot} ${open ? "is-open" : ""}`}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); onToggle(null); } }}
    >
      <button type="button" className="lk-fcard-head" aria-expanded={open} aria-controls={`fcard-${card.id}`} onClick={() => onToggle(open ? null : card.id)}>
        <Icon className="lk-fcard-icon" />
        <span>
          <strong>{card.title}</strong>
          <span>{card.summary}</span>
        </span>
      </button>
      {open && (
        <div className="lk-fcard-detail" id={`fcard-${card.id}`} role="region" aria-label={`${card.title} explained`}>
          <p>{card.detail}</p>
          <Button variant="quiet" size="sm" onClick={() => onToggle(null)}><X /> Collapse</Button>
        </div>
      )}
    </div>
  );
}
