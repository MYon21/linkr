import { createFileRoute } from "@tanstack/react-router";
import { LinkrLanding } from "../../frontend/LinkrLanding";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Linkr — One link. All your worlds. Connected." },
      {
        name: "description",
        content:
          "Create a customizable Linkr hub for your content, business, brand, and community — all in one place.",
      },
      { property: "og:title", content: "Linkr — One link. All your worlds. Connected." },
      {
        property: "og:description",
        content: "One link for your content, business, brand, and community.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LinkrLanding,
});
