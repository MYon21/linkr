import { Link2, LockKeyhole, Timer, UserRoundX } from "lucide-react";

const ITEMS = [
  { icon: LockKeyhole, title: "AES-256-GCM", text: "Client-Side Encryption" },
  { icon: Link2, title: "ONE-TIME", text: "Secure Message Links" },
  { icon: Timer, title: "AUTO-EXPIRE", text: "Time-Limited Access" },
  { icon: UserRoundX, title: "ACCOUNT-FREE", text: "Private Messaging" },
];

export function SecurityCapabilitiesBar() {
  return (
    <ul className="lk-caps lk-glass is-lime" aria-label="Security capabilities">
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <li key={title}>
          <Icon />
          <span><strong>{title}</strong><span>{text}</span></span>
        </li>
      ))}
    </ul>
  );
}
