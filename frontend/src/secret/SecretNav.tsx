import { Link2 } from "lucide-react";
import { useState } from "react";
import { SoundToggle } from "./SoundToggle";

const links = [
  { href: "/#top", label: "Home" },
  { href: "/#how", label: "How It Works" },
  { href: "/#security", label: "Security" },
  { href: "/#faq", label: "FAQ" },
];

export function SecretNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="secret-nav">
      <a className="secret-logo" href="/#top">
        <Link2 />
        Linkr
      </a>
      <nav className="secret-links" aria-label="Main navigation">
        {links.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>
      <SoundToggle />
      <a className="btn-lime nav-create" href="/create">
        Create Secret
      </a>
      <button
        type="button"
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="secret-menu"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Close" : "Menu"}
      </button>
      {open ? (
        <div className="secret-menu" id="secret-menu">
          {links.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <a className="btn-lime" href="/create">
            Create Secret
          </a>
        </div>
      ) : null}
    </header>
  );
}
