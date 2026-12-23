import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Location } from "@/lib/api-schemas/stash";
import { fetchLocation } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/locations/$id/qr")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "regenerateLocationQr",
        input: z.object({ id: z.uuid() }),
        output: Location,
        handler: async ({ input, supabase }) => {
          const token = crypto.randomUUID().replaceAll("-", "");
          const { data, error } = await supabase
            .from("qr_codes")
            .upsert(
              { location_id: input.id, token, regenerated_at: new Date().toISOString() },
              { onConflict: "location_id" },
            )
            .select("id");
          if (error) throw error;
          if (!data || data.length === 0) throw apiError(404, "Location not found");
          return fetchLocation(supabase, input.id);
        },
      }),
    ),
  },
});
