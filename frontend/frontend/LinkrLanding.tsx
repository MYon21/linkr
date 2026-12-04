import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent } from "react";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  Folder,
  Layers,
  Link2,
  Menu,
  Palette,
  Play,
  Puzzle,
  Rocket,
  Share2,
  Shield,
  ShoppingBag,
  Users,
  X,
  Youtube,
  Zap,
} from "lucide-react";

const nav = [
  { href: "#home", id: "home", label: "Home" },
  { href: "#features", id: "features", label: "Features" },
  { href: "#use-cases", id: "use-cases", label: "Use Cases" },
  { href: "#templates", id: "templates", label: "Templates" },
  { href: "#pricing", id: "pricing", label: "Pricing" },
] as const;

const phoneLinks = [
  { icon: Youtube, label: "My YouTube Channel", tone: "yt" },
  { icon: ShoppingBag, label: "My Store", tone: "store" },
  { icon: Calendar, label: "Book a Call", tone: "call" },
  { icon: Folder, label: "My Resources", tone: "files" },
] as const;

const stats = [
  { icon: Users, value: "500K+", label: "Active Users" },
  { icon: Link2, value: "10M+", label: "Links Shared" },
  { icon: Shield, value: "99.9%", label: "Uptime" },
  { icon: Rocket, value: "150+", label: "Integrations" },
] as const;

const features = [
  {
    icon: Layers,
    title: "Custom Link Hub",
    text: "A single, stunning page for all your important links.",
    more: "The phone above is the hub. Open a link to try the sample.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Analytics",
    text: "See what's working with powerful, visual insights.",
    more: "Watch Demo walks the four links so you can see a tap path.",
  },
  {
    icon: Palette,
    title: "Full Customization",
    text: "Themes, colors, layouts and your brand — your way.",
    more: "Neon, Midnight, and Lime restyle the phone immediately.",
  },
  {
    icon: Puzzle,
    title: "Integrations",
    text: "Connect your favorite tools and grow faster.",
    more: "Share Anywhere copies a sample link you can paste anywhere.",
  },
] as const;

const cases = [
  {
    title: "Creators",
    text: "Point every video, drop, and community post at one home.",
    template: "neon",
  },
  {
    title: "Businesses",
    text: "Put the store, booking link, and offer in front of every visitor.",
    template: "midnight",
  },
  {
    title: "Brands",
    text: "Keep the look, the links, and the campaign in one place.",
    template: "lime",
  },
] as const;

const slots = ["Tue 10:00", "Tue 14:30", "Wed 09:00"] as const;
const resources = ["Brand kit", "Rate card", "Press photos"] as const;

const motionOk = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function trackPointer(event: PointerEvent<HTMLElement>, xName: string, yName: string) {
  if (event.pointerType !== "mouse" || !motionOk()) return;
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty(
    xName,
    String((event.clientX - rect.left) / rect.width - 0.5),
  );
  event.currentTarget.style.setProperty(
    yName,
    String((event.clientY - rect.top) / rect.height - 0.5),
  );
}

const templates = [
  { id: "neon", name: "Neon", swatch: "swatch-neon" },
  { id: "midnight", name: "Midnight", swatch: "swatch-midnight" },
  { id: "lime", name: "Lime", swatch: "swatch-lime" },
] as const;

const plans = [
  { name: "Free", detail: "One hub, your links, a public page.", cta: "Start free" },
  { name: "Pro", detail: "Themes, analytics, and a custom look.", cta: "Go Pro" },
  { name: "Brand", detail: "Integrations and room for a team.", cta: "For brands" },
] as const;

type Panel = "start" | "login" | null;

export function LinkrLanding() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [hubName, setHubName] = useState("");
  const [hubReady, setHubReady] = useState("");
  const [loginNote, setLoginNote] = useState("");
  const [activeLink, setActiveLink] = useState(0);
  const [template, setTemplate] = useState<(typeof templates)[number]["id"]>("neon");
  const [playing, setPlaying] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [inBag, setInBag] = useState(false);
  const [slot, setSlot] = useState("");
  const [savedFiles, setSavedFiles] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [section, setSection] = useState("home");
  const [openFeature, setOpenFeature] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const formId = useId();

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: motionOk() ? "smooth" : "auto" });
  };

  const openPanel = (next: Exclude<Panel, null>) => {
    setPanel(next);
    setHubReady("");
    setLoginNote("");
    setMenuOpen(false);
    dialogRef.current?.showModal();
  };

  const closePanel = () => {
    dialogRef.current?.close();
    setPanel(null);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    const nodes = nav
      .map((item) => document.getElementById(item.id))
      .filter((node): node is HTMLElement => Boolean(node));
    const ratios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        const next = [...ratios.entries()].sort((a, b) => b[1] - a[1])[0];
        if (next && next[1] > 0) setSection(next[0]);
      },
      { rootMargin: "-20% 0px -50% 0px", threshold: [0, 0.25, 0.6] },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(
      () => setActiveLink((current) => (current + 1) % phoneLinks.length),
      900,
    );
    const stop = window.setTimeout(() => setPlaying(false), 4200);
    setInspect(false);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(stop);
    };
  }, [playing]);

  const onStart = (event: FormEvent) => {
    event.preventDefault();
    const slug = hubName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 24);
    if (!slug) return;
    setHubReady(`linkr.app/${slug}`);
  };

  return (
    <div
      className="linkr-page"
      id="top"
      ref={pageRef}
      onPointerMove={(event) => {
        const page = pageRef.current;
        if (!page || event.pointerType !== "mouse" || !motionOk()) return;
        const rect = page.getBoundingClientRect();
        page.style.setProperty("--sx", `${event.clientX - rect.left}px`);
        page.style.setProperty("--sy", `${event.clientY - rect.top}px`);
        page.classList.add("is-tracking");
      }}
      onPointerLeave={() => pageRef.current?.classList.remove("is-tracking")}
    >
      <div className="hub-glow" aria-hidden="true" />
      <div className="hub-spot" aria-hidden="true" />
      <header className="hub-nav">
        <a className="hub-logo" href="#top" aria-label="Linkr home">
          <Link2 />
          Linkr
        </a>
        <nav className="hub-links" aria-label="Main navigation">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="hub-actions">
          <button type="button" className="btn-ghost" onClick={() => openPanel("login")}>
            Log In
          </button>
          <button type="button" className="btn-lime" onClick={() => openPanel("start")}>
            Get Started Free <ArrowRight />
          </button>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="hub-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
            <span>{menuOpen ? "Close" : "Menu"}</span>
          </button>
        </div>
        {menuOpen ? (
          <div className="hub-menu" id="hub-menu">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                aria-current={section === item.id ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
            <button type="button" onClick={() => openPanel("login")}>
              Log In
            </button>
            <button type="button" className="btn-lime" onClick={() => openPanel("start")}>
              Get Started Free <ArrowRight />
            </button>
          </div>
        ) : null}
      </header>

      <main>
        <section className="hub-hero" id="home" aria-labelledby="hub-title">
          <div className="hub-copy">
            <p className="hub-kicker">
              <Zap /> The next generation link hub
            </p>
            <h1 id="hub-title">
              One Link.
              <span>All Your Worlds.</span>
              <strong>Connected.</strong>
            </h1>
            <p className="hub-lede">
              Create a powerful, customizable link hub for your content, business, brand and
              community — all in one place.
            </p>
            <div className="hub-cta">
              <button type="button" className="btn-lime" onClick={() => openPanel("start")}>
                Get Started Free <ArrowRight />
              </button>
              <a
                className="btn-demo"
                href="#demo"
                aria-pressed={playing}
                onClick={() => setPlaying((on) => !on)}
              >
                <Play /> {playing ? "Stop Demo" : "Watch Demo"}
              </a>
            </div>
            <ul className="hub-checks">
              <li>
                <Check /> Free to start
              </li>
              <li>
                <Check /> No credit card required
              </li>
              <li>
                <Check /> Set up in minutes
              </li>
            </ul>
          </div>

          <div
            className="stage"
            id="demo"
            onPointerMove={(event) => trackPointer(event, "--px", "--py")}
            onPointerLeave={(event) => {
              event.currentTarget.style.setProperty("--px", "0");
              event.currentTarget.style.setProperty("--py", "0");
            }}
          >
            <div className="globe" aria-hidden="true" />
            <div className="orbit orbit-a" aria-hidden="true" />
            <div className="orbit orbit-b" aria-hidden="true" />
            <article
              className={`phone theme-${template}${inspect ? " has-sheet" : ""}`}
              aria-label="Sample Linkr hub on a phone"
            >
              <div className="phone-bar">
                <Link2 /> Linkr
              </div>
              <div className="avatar" aria-hidden="true">
                <svg viewBox="0 0 80 80">
                  <defs>
                    <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#8d5a3c" />
                      <stop offset="1" stopColor="#5c3a28" />
                    </linearGradient>
                  </defs>
                  <circle cx="40" cy="40" r="40" fill="#1a1030" />
                  <circle cx="40" cy="34" r="16" fill="url(#skin)" />
                  <path d="M18 72c4-14 14-20 22-20s18 6 22 20" fill="url(#skin)" />
                  <rect x="24" y="30" width="32" height="10" rx="4" fill="#111" />
                  <rect x="26" y="32" width="12" height="6" rx="2" fill="#9cf" opacity="0.35" />
                  <rect x="42" y="32" width="12" height="6" rx="2" fill="#9cf" opacity="0.35" />
                </svg>
              </div>
              <p className="handle">
                @marlonyon <Check />
              </p>
              <p className="role">Creator · Entrepreneur · Investor</p>
              {inspect ? null : (
              <ul>
                {phoneLinks.map((item, index) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      className={activeLink === index ? "is-hot" : ""}
                      aria-expanded={inspect && activeLink === index}
                      onClick={() => {
                        setActiveLink(index);
                        setInspect(true);
                        setPlaying(false);
                      }}
                    >
                      <span className={`link-ico ${item.tone}`}>
                        <item.icon />
                      </span>
                      {item.label}
                      <ArrowRight />
                    </button>
                  </li>
                ))}
              </ul>
              )}
              {inspect ? (
                <div className="link-sheet" role="region" aria-label="Sample preview">
                  <button type="button" className="sheet-back" onClick={() => setInspect(false)}>
                    Back to links
                  </button>
                  <h3>{phoneLinks[activeLink].label}</h3>
                  {activeLink === 0 ? (
                    <div className={videoOn ? "is-playing" : ""}>
                      <div className="sample-bar" aria-hidden="true">
                        <span />
                      </div>
                      <button type="button" onClick={() => setVideoOn((on) => !on)}>
                        {videoOn ? "Pause sample" : "Play sample"}
                      </button>
                    </div>
                  ) : null}
                  {activeLink === 1 ? (
                    <div>
                      <p>Neon tee · sample</p>
                      <button type="button" onClick={() => setInBag((on) => !on)}>
                        {inBag ? "Remove sample item" : "Add sample item"}
                      </button>
                      {inBag ? <p className="form-note">Added on this page</p> : null}
                    </div>
                  ) : null}
                  {activeLink === 2 ? (
                    <div className="slot-row">
                      {slots.map((item) => (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={slot === item}
                          onClick={() => setSlot(item)}
                        >
                          {item}
                        </button>
                      ))}
                      {slot ? <p className="form-note">{slot} held on this page only.</p> : null}
                    </div>
                  ) : null}
                  {activeLink === 3 ? (
                    <ul className="file-list">
                      {resources.map((file) => (
                        <li key={file}>
                          <label>
                            <input
                              type="checkbox"
                              checked={savedFiles.includes(file)}
                              onChange={() =>
                                setSavedFiles((current) =>
                                  current.includes(file)
                                    ? current.filter((item) => item !== file)
                                    : [...current, file],
                                )
                              }
                            />
                            {file}
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </article>
            <div className="pedestal" aria-hidden="true" />
            <button
              type="button"
              className="float-card card-build"
              onClick={() => openPanel("start")}
            >
              <Link2 /> Build Your Hub
            </button>
            <button
              type="button"
              className="float-card card-track"
              onClick={() => {
                setOpenFeature(1);
                scrollToId("features");
              }}
            >
              <BarChart3 /> Track Performance
            </button>
            <button
              type="button"
              className="float-card card-grow"
              onClick={() => scrollToId("use-cases")}
            >
              <Users /> Grow Your Audience
            </button>
            <button
              type="button"
              className="float-card card-share"
              onClick={async () => {
                const link = "linkr.app/marlonyon";
                try {
                  await navigator.clipboard.writeText(link);
                } catch {
                  // The button still confirms the sample link when the clipboard is blocked.
                }
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2200);
              }}
            >
              <Share2 /> {copied ? "Copied" : "Share Anywhere"}
            </button>
          </div>
        </section>

        <section className="stat-bar" aria-label="Platform figures from the product concept">
          {stats.map((item) => (
            <div key={item.label}>
              <item.icon />
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </section>

        <section className="feature-block" id="features" aria-labelledby="feature-title">
          <div className="feature-head">
            <h2 id="feature-title">
              Powerful Features for
              <span>Creators, Businesses and Brands.</span>
            </h2>
            <p>
              Everything you need to organize, share and grow your online presence in one powerful
              platform.
            </p>
          </div>
          <div className="feature-grid">
            {features.map((feature, index) => (
              <article
                key={feature.title}
                className="feature-card"
                onPointerMove={(event) => {
                  if (event.pointerType !== "mouse") return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
                  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
                }}
              >
                <feature.icon />
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
                {openFeature === index ? <p className="feature-more">{feature.more}</p> : null}
                <button
                  type="button"
                  aria-expanded={openFeature === index}
                  onClick={() => setOpenFeature((current) => (current === index ? null : index))}
                >
                  {openFeature === index ? "Hide detail" : "Show detail"}
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="band" id="use-cases" aria-labelledby="cases-title">
          <h2 id="cases-title">One hub. Three kinds of worlds.</h2>
          <div className="case-grid">
            {cases.map((item) => (
              <article key={item.title} className="case-card">
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <button
                  type="button"
                  aria-pressed={template === item.template}
                  onClick={() => {
                    setTemplate(item.template);
                    scrollToId("demo");
                  }}
                >
                  Use {item.title}
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="band" id="templates" aria-labelledby="template-title">
          <h2 id="template-title">Start from a template.</h2>
          <div className="template-row" role="listbox" aria-label="Hub templates">
            {templates.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={template === item.id}
                className={template === item.id ? "is-selected" : ""}
                onClick={() => setTemplate(item.id)}
              >
                <span className={item.swatch} />
                {item.name}
              </button>
            ))}
          </div>
          <p className="template-note">Choosing a template restyles the sample phone above.</p>
        </section>

        <section className="band" id="pricing" aria-labelledby="pricing-title">
          <h2 id="pricing-title">Start free. Grow when you want.</h2>
          <div className="plan-grid">
            {plans.map((plan) => (
              <article key={plan.name}>
                <h3>{plan.name}</h3>
                <p>{plan.detail}</p>
                <button type="button" className="btn-lime" onClick={() => openPanel("start")}>
                  {plan.cta} <ArrowRight />
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="hub-footer">
        <a className="hub-logo" href="#top">
          <Link2 /> Linkr
        </a>
        <nav aria-label="Footer">
          {nav.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <p>One link for every world you share.</p>
      </footer>

      <dialog
        ref={dialogRef}
        className="hub-dialog"
        aria-labelledby="panel-title"
        onClose={() => setPanel(null)}
      >
        <button type="button" className="dialog-x" onClick={closePanel} aria-label="Close dialog">
          <X />
        </button>
        {panel === "login" ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setLoginNote("Sign-in is not connected on this preview.");
            }}
          >
            <h2 id="panel-title">Log in</h2>
            <label htmlFor={`${formId}-email`}>Email</label>
            <input id={`${formId}-email`} type="email" required autoComplete="email" />
            <label htmlFor={`${formId}-pass`}>Password</label>
            <input id={`${formId}-pass`} type="password" required autoComplete="current-password" />
            <button type="submit" className="btn-lime">
              Log In <ArrowRight />
            </button>
            {loginNote ? <p className="form-note">{loginNote}</p> : null}
          </form>
        ) : (
          <form onSubmit={onStart}>
            <h2 id="panel-title">Get started free</h2>
            <p>Name the hub. This preview only builds the link on this page.</p>
            <label htmlFor={`${formId}-hub`}>Hub name</label>
            <input
              id={`${formId}-hub`}
              value={hubName}
              onChange={(event) => setHubName(event.target.value)}
              required
              maxLength={24}
              placeholder="marlonyon"
            />
            <button type="submit" className="btn-lime">
              Create preview <ArrowRight />
            </button>
            {hubReady ? <p className="form-note">Preview link: {hubReady}</p> : null}
          </form>
        )}
      </dialog>
    </div>
  );
}
