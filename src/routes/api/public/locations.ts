import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Location, LocationKind, LocationName, LocationNote } from "@/lib/api-schemas/stash";
import { asRuleError, fetchLocation, fetchLocations } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/locations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listLocations",
        output: z.object({ locations: z.array(Location) }),
        handler: async ({ supabase }) => ({ locations: await fetchLocations(supabase) }),
      }),
      apiPost({
        name: "createLocation",
        input: z.object({
          name: LocationName,
          kind: LocationKind,
          note: LocationNote.optional(),
          parentId: z.uuid().nullable().optional(),
        }),
        output: Location,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("locations")
            .insert({ name: input.name, kind: input.kind, note: input.note ?? "", parent_id: input.parentId ?? null })
            .select("id")
            .single();
          if (error) asRuleError(error);
          return fetchLocation(supabase, data!.id);
        },
      }),
    ),
  },
});
