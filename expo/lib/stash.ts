// Pure rules for Stash: how locations nest, how a thing's place is written, and how labels are read.

export type LocationKind = "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box";

export interface LocationNode {
  id: string;
  parentId: string | null;
  name: string;
  kind: string;
}

export const KIND_ORDER: LocationKind[] = ["home", "room", "cabinet", "closet", "shelf", "drawer", "box"];

export const KIND_LABEL: Record<LocationKind, string> = {
  home: "Home",
  room: "Room",
  cabinet: "Cabinet",
  closet: "Closet",
  shelf: "Shelf",
  drawer: "Drawer",
  box: "Box",
};

/** The word shown for a kind; one this version of the app does not know reads as a plain location. */
export function kindLabel(kind: string): string {
  return (KIND_LABEL as Record<string, string | undefined>)[kind] ?? "Location";
}

export interface LocationIndex<T extends LocationNode> {
  byId: Map<string, T>;
  childrenOf: Map<string | null, T[]>;
}

export function buildIndex<T extends LocationNode>(locations: readonly T[]): LocationIndex<T> {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const childrenOf = new Map<string | null, T[]>();
  for (const location of locations) {
    // A parent that is gone leaves its children at the top level instead of hiding them.
    const parent = location.parentId && byId.has(location.parentId) ? location.parentId : null;
    const list = childrenOf.get(parent);
    if (list) list.push(location);
    else childrenOf.set(parent, [location]);
  }
  for (const list of childrenOf.values()) list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { byId, childrenOf };
}

/** The chain of locations from the outermost down to `id`. */
export function pathOf<T extends LocationNode>(index: LocationIndex<T>, id: string | null | undefined): T[] {
  const path: T[] = [];
  const seen = new Set<string>();
  let current = id ? index.byId.get(id) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId ? index.byId.get(current.parentId) : undefined;
  }
  return path;
}

/** "Bedroom → Closet → Box 04": the home itself is left out once there is something more exact to say. */
export function pathLabel<T extends LocationNode>(index: LocationIndex<T>, id: string | null | undefined): string {
  const path = pathOf(index, id);
  const shown = path.length > 1 && path[0]?.kind === "home" ? path.slice(1) : path;
  return shown.map((l) => l.name).join(" → ");
}

export function descendantIds<T extends LocationNode>(index: LocationIndex<T>, id: string): Set<string> {
  const found = new Set<string>();
  const queue = [id];
  while (queue.length > 0) {
    const next = queue.pop();
    if (next === undefined) break;
    for (const child of index.childrenOf.get(next) ?? []) {
      if (!found.has(child.id)) {
        found.add(child.id);
        queue.push(child.id);
      }
    }
  }
  return found;
}

/** A location can move anywhere except into itself or something already inside it. */
export function canMoveInto<T extends LocationNode>(index: LocationIndex<T>, movingId: string, targetId: string | null): boolean {
  if (targetId === null) return true;
  if (targetId === movingId) return false;
  return !descendantIds(index, movingId).has(targetId);
}

const LABEL_PREFIX = "stash://l/";

/** What a box's QR code holds. */
export function labelPayload(token: string): string {
  return `${LABEL_PREFIX}${token}`;
}

/** The short code printed under the QR code, in two groups people can read aloud: "A3F9-2C1B". */
export function labelCode(token: string): string {
  const head = token.slice(0, 8).toUpperCase();
  return `${head.slice(0, 4)}-${head.slice(4)}`;
}

/** Reads a scanned QR code or a typed label code. Returns the code to look up, or null when it is not a Stash label. */
export function parseLabel(raw: string): string | null {
  const text = raw.trim();
  if (text.toLowerCase().startsWith(LABEL_PREFIX)) {
    const token = text.slice(LABEL_PREFIX.length).toLowerCase();
    return /^[0-9a-f]{32}$/.test(token) ? token : null;
  }
  const code = text.toLowerCase().replace(/[\s-]/g, "");
  return /^[0-9a-f]{8}$/.test(code) || /^[0-9a-f]{32}$/.test(code) ? code : null;
}

/** Tags as typed ("cables, #winter  spare") become a clean list without repeats. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of input.split(/[,\n]/)) {
    const tag = part.trim().replace(/^#+/, "").replace(/\s+/g, " ").slice(0, 30);
    const key = tag.toLowerCase();
    if (tag && !seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags.slice(0, 12);
}

/** A whole number of 1 or more from whatever was typed; anything else falls back to 1. */
export function parseQuantity(input: string): number {
  const n = Number.parseInt(input.replace(/[^\d]/g, ""), 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, 9999);
}

export function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function initials(name: string, email: string | undefined): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
  if (words.length === 1) return (words[0] ?? "").slice(0, 2).toUpperCase();
  return (email ?? "S").slice(0, 1).toUpperCase();
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function timeAgo(iso: string, now = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(iso);
}
