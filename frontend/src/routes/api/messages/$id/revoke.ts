import { createFileRoute } from "@tanstack/react-router";
import { handleRevoke } from "../../../../server/secret-handlers";
import { getStore } from "../../../../server/store";

export const Route = createFileRoute("/api/messages/$id/revoke")({
  server: {
    handlers: {
      POST: async ({ request, params }) => handleRevoke(await getStore(), params.id, request),
    },
  },
});
