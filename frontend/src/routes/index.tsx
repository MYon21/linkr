import { createFileRoute } from "@tanstack/react-router";
import { LinkrLanding } from "../../frontend/LinkrLanding";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Linkr — One message. One link. One read. Gone." },
      {
        name: "description",
        content: "Share a private message through an encrypted, single-use link. After it is revealed, it cannot be retrieved again.",
      },
      { property: "og:title", content: "Linkr — One message. One link. One read. Gone." },
      {
        property: "og:description",
        content: "Encrypted, single-use messages. The decryption key never goes to the server.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LinkrLanding,
});
