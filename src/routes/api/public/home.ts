import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Item } from "@/lib/api-schemas/stash";
import { fetchItems } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/home")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getHome",
        output: z.object({
          displayName: z.string(),
          itemCount: z.number(),
          locationCount: z.number(),
          recentItems: z.array(Item),
          favorites: z.array(Item),
          recentLocationIds: z.array(z.uuid()),
        }),
        handler: async ({ supabase, userId }) => {
          const [profile, items, locations, recent, favorites, opened] = await Promise.all([
            supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
            supabase.from("items").select("*", { count: "exact", head: true }),
            supabase.from("locations").select("*", { count: "exact", head: true }),
            supabase.from("items").select("id").order("created_at", { ascending: false }).order("id").limit(8),
            supabase.from("favorites").select("item_id").order("created_at", { ascending: false }).order("item_id").limit(10),
            supabase
              .from("locations")
              .select("id")
              .not("last_opened_at", "is", null)
              .order("last_opened_at", { ascending: false })
              .order("id")
              .limit(6),
          ]);
          for (const result of [profile, items, locations, recent, favorites, opened]) {
            if (result.error) throw result.error;
          }
          const recentIds = (recent.data ?? []).map((r) => r.id);
          const favoriteIds = (favorites.data ?? []).map((f) => f.item_id);
          const all = await fetchItems(supabase, [...new Set([...recentIds, ...favoriteIds])]);
          const byId = new Map(all.map((item) => [item.id, item]));
          const pick = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
          return {
            displayName: profile.data?.display_name ?? "",
            itemCount: items.count ?? 0,
            locationCount: locations.count ?? 0,
            recentItems: pick(recentIds),
            favorites: pick(favoriteIds),
            recentLocationIds: (opened.data ?? []).map((l) => l.id),
          };
        },
      }),
    ),
  },
});
