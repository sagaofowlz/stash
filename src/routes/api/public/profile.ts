import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";

const Profile = z.object({
  displayName: z.string(),
  theme: z.enum(["dark", "light"]),
  memberSince: z.iso.datetime({ offset: true }),
  stats: z.object({
    items: z.number(),
    locations: z.number(),
    boxes: z.number(),
    photos: z.number(),
    favorites: z.number(),
    categories: z.number(),
    tags: z.number(),
  }),
});

type DB = Parameters<Parameters<typeof apiGet>[0]["handler"]>[0]["supabase"];

async function loadProfile(supabase: DB, userId: string) {
  let profile = await supabase.from("profiles").select("display_name, theme, created_at").eq("id", userId).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) {
    const created = await supabase.from("profiles").insert({ id: userId }).select("display_name, theme, created_at").single();
    if (created.error) throw created.error;
    profile = created;
  }
  const count = async (table: "items" | "locations" | "item_photos" | "favorites" | "categories" | "tags") => {
    const { count: n, error } = await supabase.from(table).select("*", { count: "exact", head: true });
    if (error) throw error;
    return n ?? 0;
  };
  const countBoxes = async () => {
    const { count: n, error } = await supabase.from("locations").select("*", { count: "exact", head: true }).eq("kind", "box");
    if (error) throw error;
    return n ?? 0;
  };
  const [items, locations, boxes, photos, favorites, categories, tags] = await Promise.all([
    count("items"),
    count("locations"),
    countBoxes(),
    count("item_photos"),
    count("favorites"),
    count("categories"),
    count("tags"),
  ]);
  const row = profile.data!;
  return {
    displayName: row.display_name,
    theme: row.theme === "light" ? ("light" as const) : ("dark" as const),
    memberSince: row.created_at,
    stats: { items, locations, boxes, photos, favorites, categories, tags },
  };
}

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        output: Profile,
        handler: ({ supabase, userId }) => loadProfile(supabase, userId),
      }),
      apiPatch({
        name: "updateProfile",
        input: z.object({
          displayName: z.string().trim().max(60, "Keep your name under 60 characters").optional(),
          theme: z.enum(["dark", "light"]).optional(),
        }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          await loadProfile(supabase, userId);
          const changes = withoutUndefined({ display_name: input.displayName, theme: input.theme });
          if (Object.keys(changes).length > 0) {
            const { error } = await supabase.from("profiles").update(changes).eq("id", userId);
            if (error) throw error;
          }
          return loadProfile(supabase, userId);
        },
      }),
    ),
  },
});
