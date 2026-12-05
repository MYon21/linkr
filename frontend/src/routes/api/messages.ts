import { createFileRoute } from "@tanstack/react-router";
import { handleCreate } from "../../server/secret-handlers";
import { getStore } from "../../server/store";

export const Route = createFileRoute("/api/messages")({
  server: {
    handlers: {
      POST: async ({ request }) => handleCreate(await getStore(), request),
    },
  },
});
