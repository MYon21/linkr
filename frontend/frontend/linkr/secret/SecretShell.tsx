import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LinkrNavigation } from "../LinkrNavigation";

/** Shared frame for the create and recipient pages: same environment as the landing page. */
export function SecretShell({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "danger" }) {
  return (
    <div className="lk-page ls-page" data-tone={tone}>
      <div className="lk-env" aria-hidden="true"><i /><i /><i /></div>
      <LinkrNavigation workspace />
      <main className="ls-main">{children}</main>
      <footer className="ls-foot">
        <nav className="ls-foot-links" aria-label="Footer">
          <Link to="/">Home</Link>
          <Link to="/create">Create a Secret</Link>
          <Link to="/" hash="security">Security</Link>
          <Link to="/" hash="faq">FAQ</Link>
        </nav>
        LINKR · PRIVATE BY DESIGN · ONE MESSAGE. ONE LINK. ONE READ. <em>GONE.</em>
      </footer>
    </div>
  );
}
