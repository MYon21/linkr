import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Menu, Play, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LinkrMark } from "./icons";

const LINKS = [
  { id: "top", label: "Home" },
  { id: "features", label: "Features" },
  { id: "how-it-works", label: "How It Works" },
  { id: "security", label: "Security" },
  { id: "faq", label: "FAQ" },
];

export function LinkrNavigation({ workspace = false }: { workspace?: boolean }) {
  const [active, setActive] = useState("top");
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (workspace) return;
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      const line = window.innerHeight * 0.35;
      let current = "top";
      for (const { id } of LINKS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [workspace]);

  return (
    <header className={`lk-nav ${scrolled || workspace ? "is-scrolled" : ""} ${workspace ? "lk-nav-workspace" : ""}`}>
      <div className="lk-wrap lk-nav-inner">
        <Link className="lk-brand" to="/" hash="top" aria-label="Linkr home"><LinkrMark /> Linkr</Link>
        <nav className={`lk-nav-links ${menu ? "is-open" : ""}`} aria-label="Main navigation" id="lk-nav-links">
          {LINKS.map((l) => (
            <Link key={l.id} to="/" hash={l.id} className={!workspace && active === l.id ? "is-active" : ""} aria-current={!workspace && active === l.id ? "true" : undefined} onClick={() => setMenu(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="lk-nav-actions">
          <Button asChild variant="quiet" className="lk-nav-how"><Link to="/" hash={workspace ? "top" : "how-it-works"}>{workspace ? <ArrowLeft /> : <span className="lk-play"><Play /></span>}{workspace ? "Back to Home" : "How It Works"}</Link></Button>
          <Button asChild variant="brand" className="lk-nav-create"><Link to="/create" onClick={() => setMenu(false)}>Create a Secret <ArrowRight /></Link></Button>
          <Button variant="ghost" size="icon" className="lk-nav-menu" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} aria-controls="lk-nav-links" onClick={() => setMenu((m) => !m)}>
            {menu ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
    </header>
  );
}
