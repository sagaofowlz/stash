import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Item, ItemDescription, ItemName, Quantity, TagList } from "@/lib/api-schemas/stash";
import { asRuleError, fetchItem, fetchItems, setFavorite, syncTags } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/items")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listItems",
        input: z.object({
          // Matches name, description, category, tags and every level of the storage location.
          q: z.string().trim().max(80).optional(),
          categoryId: z.uuid().optional(),
          uncategorized: z.boolean().optional(),
          locationId: z.uuid().optional(),
          unplaced: z.boolean().optional(),
          favorite: z.boolean().optional(),
          limit: z.number().int().min(1).max(60).optional(),
          offset: z.number().int().min(0).optional(),
        }),
        output: z.object({ items: z.array(Item), hasMore: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const limit = input.limit ?? 30;
          const offset = input.offset ?? 0;
          if (input.q) {
            const found = await supabase.rpc("search_item_ids", { q: input.q });
            if (found.error) throw found.error;
            const ids = found.data as unknown as string[];
            return { items: await fetchItems(supabase, ids), hasMore: false };
          }
          let favoriteIds: string[] | null = null;
          if (input.favorite) {
            const favorites = await supabase.from("favorites").select("item_id").limit(1000);
            if (favorites.error) throw favorites.error;
            favoriteIds = favorites.data.map((f) => f.item_id);
            if (favoriteIds.length === 0) return { items: [], hasMore: false };
          }
          let query = supabase
            .from("items")
            .select("id")
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(offset, offset + limit);
          if (input.categoryId) query = query.eq("category_id", input.categoryId);
          if (input.uncategorized) query = query.is("category_id", null);
          if (input.locationId) query = query.eq("location_id", input.locationId);
          if (input.unplaced) query = query.is("location_id", null);
          if (favoriteIds) query = query.in("id", favoriteIds.slice(0, 200));
          const { data, error } = await query;
          if (error) throw error;
          const ids = data.slice(0, limit).map((row) => row.id);
          return { items: await fetchItems(supabase, ids), hasMore: data.length > limit };
        },
      }),
      apiPost({
        name: "createItem",
        input: z.object({
          name: ItemName,
          description: ItemDescription.optional(),
          quantity: Quantity.optional(),
          categoryId: z.uuid().nullable().optional(),
          locationId: z.uuid().nullable().optional(),
          tags: TagList.optional(),
          favorite: z.boolean().optional(),
        }),
        output: Item,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("items")
            .insert({
              name: input.name,
              description: input.description ?? "",
              quantity: input.quantity ?? 1,
              category_id: input.categoryId ?? null,
              location_id: input.locationId ?? null,
            })
            .select("id")
            .single();
          if (error) asRuleError(error);
          const id = data!.id;
          if (input.tags && input.tags.length > 0) await syncTags(supabase, id, input.tags);
          if (input.favorite) await setFavorite(supabase, id, true);
          return fetchItem(supabase, id);
        },
      }),
    ),
  },
});
