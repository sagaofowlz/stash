import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Category } from "@/lib/api-schemas/stash";

export const Route = createFileRoute("/api/public/categories")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCategories",
        output: z.object({ categories: z.array(Category), uncategorizedCount: z.number(), tags: z.array(z.string()) }),
        handler: async ({ supabase }) => {
          const [categories, counts, tags] = await Promise.all([
            supabase.from("categories").select("id, name").order("name").order("id").limit(1000),
            supabase.rpc("category_item_counts"),
            supabase.from("tags").select("name").order("name").limit(1000),
          ]);
          if (categories.error) throw categories.error;
          if (counts.error) throw counts.error;
          if (tags.error) throw tags.error;
          const countById = new Map(counts.data.map((c) => [c.category_id, Number(c.item_count)]));
          return {
            categories: categories.data.map((c) => ({ id: c.id, name: c.name, itemCount: countById.get(c.id) ?? 0 })),
            uncategorizedCount: counts.data.filter((c) => c.category_id === null).reduce((n, c) => n + Number(c.item_count), 0),
            tags: tags.data.map((t) => t.name),
          };
        },
      }),
      apiPost({
        name: "createCategory",
        input: z.object({ name: z.string().trim().min(1, "Give the category a name").max(40) }),
        output: Category,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("categories").insert({ name: input.name }).select("id, name").single();
          if (error) {
            if (error.code === "23505") throw apiError(409, "You already have a category with that name");
            throw error;
          }
          return { id: data.id, name: data.name, itemCount: 0 };
        },
      }),
    ),
  },
});
