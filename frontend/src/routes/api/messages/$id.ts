import { createFileRoute } from "@tanstack/react-router";
import { handleReveal, handleStatus } from "../../../server/secret-handlers";
import { getStore } from "../../../server/store";

export const Route = createFileRoute("/api/messages/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => handleStatus(await getStore(), params.id),
      POST: async ({ request, params }) => handleReveal(await getStore(), params.id, request),
    },
  },
});
