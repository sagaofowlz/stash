import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";
import { Item, ItemDescription, ItemName, Quantity, TagList } from "@/lib/api-schemas/stash";
import { asRuleError, fetchItem, removePhotoFiles, setFavorite, syncTags } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/items/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getItem",
        input: z.object({ id: z.uuid() }),
        output: Item,
        handler: ({ input, supabase }) => fetchItem(supabase, input.id),
      }),
      apiPatch({
        name: "updateItem",
        input: z.object({
          id: z.uuid(),
          name: ItemName.optional(),
          description: ItemDescription.optional(),
          quantity: Quantity.optional(),
          categoryId: z.uuid().nullable().optional(),
          // null takes the item out of its storage location.
          locationId: z.uuid().nullable().optional(),
          tags: TagList.optional(),
          favorite: z.boolean().optional(),
        }),
        output: Item,
        handler: async ({ input, supabase }) => {
          const changes: { name?: string; description?: string; quantity?: number; category_id?: string | null; location_id?: string | null } =
            withoutUndefined({ name: input.name, description: input.description, quantity: input.quantity });
          if (input.categoryId !== undefined) changes.category_id = input.categoryId;
          if (input.locationId !== undefined) changes.location_id = input.locationId;
          if (Object.keys(changes).length > 0) {
            const { data, error } = await supabase.from("items").update(changes).eq("id", input.id).select("id");
            if (error) asRuleError(error);
            if (!data || data.length === 0) throw apiError(404, "Item not found");
          }
          if (input.tags) await syncTags(supabase, input.id, input.tags);
          if (input.favorite !== undefined) await setFavorite(supabase, input.id, input.favorite);
          return fetchItem(supabase, input.id);
        },
      }),
      apiDelete({
        name: "deleteItem",
        input: z.object({ id: z.uuid() }),
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ input, supabase }) => {
          await removePhotoFiles(supabase, [input.id]);
          const { data, error } = await supabase.from("items").delete().eq("id", input.id).select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Item not found");
          return { deleted: true as const };
        },
      }),
    ),
  },
});
