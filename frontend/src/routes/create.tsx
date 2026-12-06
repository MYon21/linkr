import { createFileRoute } from "@tanstack/react-router";
import { CreateSecretPage } from "../../frontend/linkr/secret/CreateSecretPage";

export const Route = createFileRoute("/create")({
  head: () => ({ meta: [
    { title: "Create a secret — Linkr" },
    { name: "description", content: "Write a private message, encrypt it in your browser and share a link that works for one read." },
    { property: "og:title", content: "Create a secret — Linkr" },
    { property: "og:description", content: "Some things are meant to disappear. Share a private message through a single-use link." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: CreateSecretPage,
});
