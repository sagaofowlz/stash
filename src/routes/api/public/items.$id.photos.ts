import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Item } from "@/lib/api-schemas/stash";
import { decodeBase64, fetchItem, PHOTO_BUCKET } from "@/lib/stash.server";

const MAX_PHOTOS = 12;

export const Route = createFileRoute("/api/public/items/$id/photos")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addItemPhoto",
        input: z.object({
          id: z.uuid(),
          // A JPEG the phone already shrank, base64 encoded.
          base64: z.string().min(100).max(5_500_000),
          width: z.number().int().min(1).max(10000),
          height: z.number().int().min(1).max(10000),
          // Replaces this photo instead of adding one.
          replacePhotoId: z.uuid().optional(),
        }),
        output: Item,
        handler: async ({ input, supabase, userId }) => {
          const existing = await supabase
            .from("item_photos")
            .select("id, storage_path, position")
            .eq("item_id", input.id)
            .order("position");
          if (existing.error) throw existing.error;
          const owner = await supabase.from("items").select("id").eq("id", input.id).maybeSingle();
          if (owner.error) throw owner.error;
          if (!owner.data) throw apiError(404, "Item not found");
          const replaced = input.replacePhotoId ? existing.data.find((p) => p.id === input.replacePhotoId) : undefined;
          if (input.replacePhotoId && !replaced) throw apiError(404, "Photo not found");
          if (!replaced && existing.data.length >= MAX_PHOTOS) {
            throw apiError(400, `An item can hold up to ${MAX_PHOTOS} photos`);
          }
          const bytes = decodeBase64(input.base64);
          if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw apiError(400, "That photo could not be read");
          const path = `${userId}/${input.id}/${crypto.randomUUID()}.jpg`;
          const uploaded = await supabase.storage
            .from(PHOTO_BUCKET)
            .upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
          if (uploaded.error) throw uploaded.error;
          const position = replaced ? replaced.position : (existing.data.at(-1)?.position ?? -1) + 1;
          const row = await supabase
            .from("item_photos")
            .insert({ item_id: input.id, storage_path: path, width: input.width, height: input.height, position });
          if (row.error) {
            await supabase.storage.from(PHOTO_BUCKET).remove([path]);
            throw row.error;
          }
          if (replaced) {
            await supabase.from("item_photos").delete().eq("id", replaced.id);
            await supabase.storage.from(PHOTO_BUCKET).remove([replaced.storage_path]);
          }
          return fetchItem(supabase, input.id);
        },
      }),
    ),
  },
});
