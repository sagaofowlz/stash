import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/categories/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteCategory",
        // Items in the category stay, without a category.
        input: z.object({ id: z.uuid() }),
        output: z.object({ deleted: z.literal(true) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("categories").delete().eq("id", input.id).select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Category not found");
          return { deleted: true as const };
        },
      }),
    ),
  },
});
