import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { fetchLocations } from "@/lib/stash.server";

const ExportItem = z.object({
  name: z.string(),
  description: z.string(),
  quantity: z.number(),
  category: z.string(),
  location: z.string(),
  tags: z.array(z.string()),
  favorite: z.boolean(),
  photos: z.number(),
  addedAt: z.iso.datetime({ offset: true }),
});

export const Route = createFileRoute("/api/public/export")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "exportData",
        output: z.object({
          exportedAt: z.iso.datetime({ offset: true }),
          locations: z.array(z.object({ path: z.string(), kind: z.string(), note: z.string(), labelCode: z.string() })),
          items: z.array(ExportItem),
        }),
        handler: async ({ supabase }) => {
          const locations = await fetchLocations(supabase);
          const byId = new Map(locations.map((l) => [l.id, l]));
          const pathOf = (id: string | null): string => {
            const names: string[] = [];
            let current = id ? byId.get(id) : undefined;
            for (let hops = 0; current && hops < 64; hops += 1) {
              names.unshift(current.name);
              current = current.parentId ? byId.get(current.parentId) : undefined;
            }
            return names.join(" → ");
          };
          const items: z.input<typeof ExportItem>[] = [];
          const page = 500;
          for (let from = 0; ; from += page) {
            const { data, error } = await supabase
              .from("items")
              .select(
                "name, description, quantity, location_id, created_at, categories(name), item_tags(tags(name)), favorites(item_id), item_photos(id)",
              )
              .order("created_at", { ascending: true })
              .order("id", { ascending: true })
              .range(from, from + page - 1);
            if (error) throw error;
            for (const row of data) {
              const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
              items.push({
                name: row.name,
                description: row.description,
                quantity: row.quantity,
                category: category?.name ?? "",
                location: pathOf(row.location_id),
                tags: row.item_tags.flatMap((t) => {
                  const tag = Array.isArray(t.tags) ? t.tags[0] : t.tags;
                  return tag ? [tag.name] : [];
                }),
                favorite: row.favorites.length > 0,
                photos: row.item_photos.length,
                addedAt: row.created_at,
              });
            }
            if (data.length < page) break;
          }
          return {
            exportedAt: new Date().toISOString(),
            locations: locations.map((l) => ({
              path: pathOf(l.id),
              kind: l.kind,
              note: l.note,
              labelCode: l.qrToken.slice(0, 8).toUpperCase(),
            })),
            items,
          };
        },
      }),
    ),
  },
});
