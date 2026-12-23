import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";

type DB = SupabaseClient<Database>;

export const PHOTO_BUCKET = "item-photos";
const PAGE = 1000;

const ITEM_SELECT =
  "id, name, description, quantity, category_id, location_id, created_at, updated_at, categories(name), item_photos(id, storage_path, width, height, position, created_at), item_tags(tags(name)), favorites(item_id)" as const;

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Items for the given ids, in the same order, with private photo links signed for an hour. */
export async function fetchItems(supabase: DB, ids: string[]) {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("items").select(ITEM_SELECT).in("id", ids);
  if (error) throw error;
  const paths = data.flatMap((row) => row.item_photos.map((p) => p.storage_path));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
    if (signed.error) throw signed.error;
    for (const entry of signed.data) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }
  const byId = new Map(data.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const photos = [...row.item_photos]
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
      .flatMap((p) => {
        const url = urls.get(p.storage_path);
        return url ? [{ id: p.id, url, key: p.storage_path, width: p.width, height: p.height }] : [];
      });
    return [
      {
        id: row.id,
        name: row.name,
        description: row.description,
        quantity: row.quantity,
        categoryId: row.category_id,
        categoryName: one(row.categories)?.name ?? null,
        locationId: row.location_id,
        favorite: row.favorites.length > 0,
        tags: row.item_tags.flatMap((t) => {
          const tag = one(t.tags);
          return tag ? [tag.name] : [];
        }).sort((a, b) => a.localeCompare(b)),
        photos,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    ];
  });
}

export async function fetchItem(supabase: DB, id: string) {
  const [item] = await fetchItems(supabase, [id]);
  if (!item) throw apiError(404, "Item not found");
  return item;
}

/** Every location the caller owns, with its QR token and how many items sit directly in it. */
export async function fetchLocations(supabase: DB, onlyId?: string) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from("locations")
      .select("id, parent_id, kind, name, note, last_opened_at, created_at, qr_codes(token)")
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (onlyId) query = query.eq("id", onlyId);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  const counts = await supabase.rpc("location_item_counts");
  if (counts.error) throw counts.error;
  const countById = new Map(counts.data.map((c) => [c.location_id, Number(c.item_count)]));
  return rows.map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    kind: row.kind as "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box",
    name: row.name,
    note: row.note,
    qrToken: one(row.qr_codes)?.token ?? "",
    itemCount: countById.get(row.id) ?? 0,
    lastOpenedAt: row.last_opened_at,
    createdAt: row.created_at,
  }));
}

export async function fetchLocation(supabase: DB, id: string) {
  const [location] = await fetchLocations(supabase, id);
  if (!location) throw apiError(404, "Location not found");
  return location;
}

/** Replaces an item's tags with `names`, creating tags the caller does not have yet. */
export async function syncTags(supabase: DB, itemId: string, names: string[]) {
  const wanted = new Map<string, string>();
  for (const raw of names) {
    const name = raw.trim().replace(/^#/, "");
    if (name) wanted.set(name.toLowerCase(), name);
  }
  const existing = await supabase.from("tags").select("id, name").limit(PAGE);
  if (existing.error) throw existing.error;
  const idByLower = new Map(existing.data.map((t) => [t.name.toLowerCase(), t.id]));
  const missing = [...wanted.entries()].filter(([lower]) => !idByLower.has(lower)).map(([, name]) => ({ name }));
  if (missing.length > 0) {
    const created = await supabase.from("tags").insert(missing).select("id, name");
    if (created.error) throw created.error;
    for (const t of created.data) idByLower.set(t.name.toLowerCase(), t.id);
  }
  const cleared = await supabase.from("item_tags").delete().eq("item_id", itemId);
  if (cleared.error) throw cleared.error;
  const links = [...wanted.keys()].flatMap((lower) => {
    const tagId = idByLower.get(lower);
    return tagId ? [{ item_id: itemId, tag_id: tagId }] : [];
  });
  if (links.length > 0) {
    const linked = await supabase.from("item_tags").insert(links);
    if (linked.error) throw linked.error;
  }
  // Tags no item uses any more would only clutter search suggestions.
  const used = await supabase.from("item_tags").select("tag_id").limit(PAGE * 5);
  if (!used.error) {
    const usedIds = new Set(used.data.map((u) => u.tag_id));
    const unused = [...idByLower.values()].filter((id) => !usedIds.has(id));
    if (unused.length > 0) await supabase.from("tags").delete().in("id", unused);
  }
}

export async function setFavorite(supabase: DB, itemId: string, favorite: boolean) {
  const result = favorite
    ? await supabase.from("favorites").upsert({ item_id: itemId }, { onConflict: "user_id,item_id" })
    : await supabase.from("favorites").delete().eq("item_id", itemId);
  if (result.error) throw result.error;
}

/** Deletes the stored photo files for the given items. Rows go with the items themselves. */
export async function removePhotoFiles(supabase: DB, itemIds: string[]) {
  for (let i = 0; i < itemIds.length; i += 100) {
    const chunk = itemIds.slice(i, i + 100);
    const { data, error } = await supabase.from("item_photos").select("storage_path").in("item_id", chunk);
    if (error) throw error;
    const paths = data.map((p) => p.storage_path);
    if (paths.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  }
}

export function decodeBase64(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, "");
  let binary: string;
  try {
    binary = atob(clean);
  } catch {
    throw apiError(400, "That photo could not be read");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Turns a database rule violation into a message the phone can show. */
export function asRuleError(error: { code?: string; message: string }): never {
  if (error.code === "23514" || error.code === "23503") throw apiError(400, error.message);
  throw error;
}

export function siteUrl(request: Request): string {
  const configured = process.env["LOVABLE_SITE_URL"];
  return (configured && configured.length > 0 ? configured : new URL(request.url).origin).replace(/\/$/, "");
}
