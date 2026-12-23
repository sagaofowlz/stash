import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/qr")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "resolveQr",
        // The full token from a scanned label, or the 8-character code printed under it.
        input: z.object({ code: z.string().trim().min(8).max(64) }),
        output: z.object({ locationId: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const code = input.code.toLowerCase().replace(/[^0-9a-f]/g, "");
          if (code.length < 8) throw apiError(404, "No storage location matches that label");
          const query = supabase.from("qr_codes").select("location_id").limit(2);
          const { data, error } = code.length >= 32 ? await query.eq("token", code) : await query.like("token", `${code}%`);
          if (error) throw error;
          const match = data[0];
          if (!match || data.length > 1) throw apiError(404, "No storage location matches that label");
          return { locationId: match.location_id };
        },
      }),
    ),
  },
});
