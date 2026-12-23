import { useMemo } from "react";

import { listCategories, listLocations } from "@/lib/api.gen";
import { useQuery } from "@/lib/query";
import { buildIndex, pathLabel } from "@/lib/stash";

import type { Location } from "./rows";

const NONE: Location[] = [];

/** Every storage location, with the lookups screens need to write a thing's place. */
export function useLocations() {
  const query = useQuery("locations", listLocations);
  const locations = query.data?.locations ?? NONE;
  const index = useMemo(() => buildIndex(locations), [locations]);
  const pathFor = useMemo(() => (id: string | null | undefined) => pathLabel(index, id), [index]);
  return { ...query, locations, index, pathFor };
}

export function useCategories() {
  return useQuery("categories", listCategories);
}
