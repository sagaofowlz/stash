import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";
import { Item } from "@/lib/api-schemas/stash";
import { fetchItem, PHOTO_BUCKET } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/photos/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteItemPhoto",
        input: z.object({ id: z.uuid() }),
        output: Item,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("item_photos")
            .delete()
            .eq("id", input.id)
            .select("item_id, storage_path");
          if (error) throw error;
          const photo = data[0];
          if (!photo) throw apiError(404, "Photo not found");
          await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
          return fetchItem(supabase, photo.item_id);
        },
      }),
    ),
  },
});
