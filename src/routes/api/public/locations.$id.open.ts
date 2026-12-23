import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/locations/$id/open")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "markLocationOpened",
        input: z.object({ id: z.uuid() }),
        output: z.object({ openedAt: z.iso.datetime({ offset: true }) }),
        handler: async ({ input, supabase }) => {
          const openedAt = new Date().toISOString();
          const { error } = await supabase.from("locations").update({ last_opened_at: openedAt }).eq("id", input.id);
          if (error) throw error;
          return { openedAt };
        },
      }),
    ),
  },
});
