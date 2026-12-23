import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPatch, withoutUndefined } from "@/lib/api-route";
import { Location, LocationKind, LocationName, LocationNote } from "@/lib/api-schemas/stash";
import { asRuleError, fetchLocation, removePhotoFiles } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/locations/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateLocation",
        input: z.object({
          id: z.uuid(),
          name: LocationName.optional(),
          kind: LocationKind.optional(),
          note: LocationNote.optional(),
          // null moves the location to the top level.
          parentId: z.uuid().nullable().optional(),
        }),
        output: Location,
        handler: async ({ input, supabase }) => {
          const changes = withoutUndefined({ name: input.name, kind: input.kind, note: input.note });
          const update = input.parentId === undefined ? changes : { ...changes, parent_id: input.parentId };
          if (Object.keys(update).length > 0) {
            const { data, error } = await supabase.from("locations").update(update).eq("id", input.id).select("id");
            if (error) asRuleError(error);
            if (!data || data.length === 0) throw apiError(404, "Location not found");
          }
          return fetchLocation(supabase, input.id);
        },
      }),
      apiDelete({
        name: "deleteLocation",
        input: z.object({
          id: z.uuid(),
          // keep: items and sub-locations move up one level. delete: everything inside goes too.
          contents: z.enum(["keep", "delete"]),
        }),
        output: z.object({ deleted: z.literal(true), movedToId: z.uuid().nullable() }),
        handler: async ({ input, supabase }) => {
          const location = await supabase.from("locations").select("id, parent_id").eq("id", input.id).maybeSingle();
          if (location.error) throw location.error;
          if (!location.data) throw apiError(404, "Location not found");
          if (input.contents === "delete") {
            const subtree = await supabase.rpc("location_subtree", { p_id: input.id });
            if (subtree.error) throw subtree.error;
            const locationIds = subtree.data as unknown as string[];
            const itemIds: string[] = [];
            for (let i = 0; i < locationIds.length; i += 100) {
              const { data, error } = await supabase
                .from("items")
                .select("id")
                .in("location_id", locationIds.slice(i, i + 100))
                .limit(5000);
              if (error) throw error;
              itemIds.push(...data.map((row) => row.id));
            }
            await removePhotoFiles(supabase, itemIds);
          }
          const { error } = await supabase.rpc("delete_location", { p_id: input.id, p_mode: input.contents });
          if (error) throw error;
          return { deleted: true as const, movedToId: input.contents === "keep" ? location.data.parent_id : null };
        },
      }),
    ),
  },
});
