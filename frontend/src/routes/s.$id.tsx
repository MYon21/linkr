import { createFileRoute } from "@tanstack/react-router";
import { RecipientMessagePage } from "../../frontend/linkr/secret/RecipientMessagePage";

// Deliberately no loader: the page shell says nothing about the message, so link
// previews and scanners that fetch this URL learn nothing and use nothing up.
export const Route = createFileRoute("/s/$id")({
  head: () => ({ meta: [
    { title: "You have a secret message — Linkr" },
    { name: "description", content: "Someone sent you a private message through Linkr. It can be revealed once." },
    { property: "og:title", content: "You have a secret message — Linkr" },
    { property: "og:description", content: "A private message is waiting. It can be revealed once." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: SecretRoute,
});

function SecretRoute() {
  const { id } = Route.useParams();
  return <RecipientMessagePage key={id} id={id} />;
}
