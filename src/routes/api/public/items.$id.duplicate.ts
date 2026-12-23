import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Item } from "@/lib/api-schemas/stash";
import { fetchItem, PHOTO_BUCKET, syncTags } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/items/$id/duplicate")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "duplicateItem",
        input: z.object({ id: z.uuid() }),
        output: Item,
        handler: async ({ input, supabase, userId }) => {
          const source = await supabase
            .from("items")
            .select("name, description, quantity, category_id, location_id, item_photos(storage_path, width, height, position)")
            .eq("id", input.id)
            .maybeSingle();
          if (source.error) throw source.error;
          if (!source.data) throw apiError(404, "Item not found");
          const original = await fetchItem(supabase, input.id);
          const copyName = `${source.data.name} (copy)`.slice(0, 80);
          const created = await supabase
            .from("items")
            .insert({
              name: copyName,
              description: source.data.description,
              quantity: source.data.quantity,
              category_id: source.data.category_id,
              location_id: source.data.location_id,
            })
            .select("id")
            .single();
          if (created.error) throw created.error;
          const newId = created.data.id;
          if (original.tags.length > 0) await syncTags(supabase, newId, original.tags);
          for (const photo of source.data.item_photos) {
            const path = `${userId}/${newId}/${crypto.randomUUID()}.jpg`;
            const copied = await supabase.storage.from(PHOTO_BUCKET).copy(photo.storage_path, path);
            if (copied.error) continue;
            const row = await supabase.from("item_photos").insert({
              item_id: newId,
              storage_path: path,
              width: photo.width,
              height: photo.height,
              position: photo.position,
            });
            if (row.error) await supabase.storage.from(PHOTO_BUCKET).remove([path]);
          }
          return fetchItem(supabase, newId);
        },
      }),
    ),
  },
});
