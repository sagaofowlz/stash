import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers } from "@/lib/api-route";
import { PHOTO_BUCKET } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteAccount",
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ supabase, userId }) => {
          // Everything the person stored goes first, as them, so row-level security still applies.
          for (;;) {
            const { data, error } = await supabase.from("item_photos").select("id, storage_path").limit(200);
            if (error) throw error;
            if (data.length === 0) break;
            await supabase.storage.from(PHOTO_BUCKET).remove(data.map((p) => p.storage_path));
            const removed = await supabase.from("item_photos").delete().in("id", data.map((p) => p.id));
            if (removed.error) throw removed.error;
          }
          for (const table of ["items", "locations", "categories", "tags"] as const) {
            const { error } = await supabase.from(table).delete().eq("user_id", userId);
            if (error) throw error;
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true as const };
        },
      }),
    ),
  },
});
