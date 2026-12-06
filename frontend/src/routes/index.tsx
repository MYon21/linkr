import { createFileRoute } from "@tanstack/react-router";
import { LinkrLanding } from "../../frontend/LinkrLanding";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Linkr — One message. One link. One read. Gone." },
    { name: "description", content: "Linkr is a privacy-first way to share a private message through a single-use link that becomes unusable after one read." },
    { property: "og:title", content: "Linkr — One message. One link. One read. Gone." },
    { property: "og:description", content: "Private by design. Share a message through a link that works exactly once." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: LinkrLanding,
});
