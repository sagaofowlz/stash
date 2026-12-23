// Sample-data mode: made-up belongings and a made-up person, shown in place of the account's own
// records so store screenshots never show anyone's real inventory. A link with
// `lovable-sample-data=1` in its query turns it on and `lovable-sample-data=0` turns it off.
// The mode lives in memory only, so a restart turns it off; writes and the database are untouched.
import type { Session } from "@supabase/supabase-js";
import { Asset } from "expo-asset";
import { useSyncExternalStore } from "react";

import type {
  GetHomeOutput,
  GetItemOutput,
  GetProfileOutput,
  ListCategoriesOutput,
  ListItemsOutput,
  ListLocationsOutput,
} from "./api.gen";

export const SAMPLE_PARAM = "lovable-sample-data";

let on = false;
const listeners = new Set<() => void>();

export function sampleDataOn(): boolean {
  return on;
}

export function setSampleData(next: boolean) {
  if (next === on) return;
  on = next;
  for (const notify of listeners) notify();
}

export function useSampleData(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => on,
    () => on,
  );
}

export const SAMPLE_SESSION = {
  user: {
    id: "sample-user",
    email: "maya.lindqvist@example.com",
    user_metadata: { display_name: "Maya Lindqvist" },
  },
} as unknown as Session;

type Item = GetItemOutput;
type Location = ListLocationsOutput["locations"][number];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

function place(
  id: string,
  parentId: string | null,
  kind: Location["kind"],
  name: string,
  qrToken: string,
  opened: number | null,
  note = "",
): Location {
  return { id, parentId, kind, name, note, qrToken, itemCount: 0, lastOpenedAt: opened === null ? null : ago(opened), createdAt: ago(90 * DAY) };
}

const PLACES: Location[] = [
  place("sample-home", null, "home", "Home", "7c1e09b4d2a84f6e", null),
  place("sample-bedroom", "sample-home", "room", "Bedroom", "b83f5a1027cd4e9a", 9 * DAY),
  place("sample-closet", "sample-bedroom", "closet", "Closet", "e4902d7fa61b4c38", 2 * DAY),
  place("sample-box-04", "sample-closet", "box", "Box 04", "a3f92c1b5d8e4f07", 2 * HOUR, "Winter things and keepsakes"),
  place("sample-garage", "sample-home", "room", "Garage", "19d6c4ab83e04f52", 6 * DAY),
  place("sample-shelf-b", "sample-garage", "shelf", "Shelf B", "5fb07e3c92a14d68", 26 * HOUR),
  place("sample-kitchen", "sample-home", "room", "Kitchen", "c26a8f1e40d74b93", 12 * DAY),
  place("sample-pan-drawer", "sample-kitchen", "drawer", "Pan drawer", "0e7d3b96f5c2481a", 3 * DAY),
];

const CATEGORY_IDS: Record<string, string> = {
  Electronics: "sample-cat-electronics",
  Clothing: "sample-cat-clothing",
  Tools: "sample-cat-tools",
  Kitchen: "sample-cat-kitchen",
  Keepsakes: "sample-cat-keepsakes",
  Documents: "sample-cat-documents",
  Books: "sample-cat-books",
};

const PHOTOS: Record<string, number> = {
  camera: require("../assets/sample/camera.jpg") as number,
  drill: require("../assets/sample/drill.jpg") as number,
  scarf: require("../assets/sample/scarf.jpg") as number,
  boots: require("../assets/sample/boots.jpg") as number,
  skillet: require("../assets/sample/skillet.jpg") as number,
  ornaments: require("../assets/sample/ornaments.jpg") as number,
};

function thing(
  id: string,
  name: string,
  description: string,
  quantity: number,
  category: string,
  locationId: string,
  tags: string[],
  photo: string | null,
  added: number,
  favorite = false,
): Item {
  const source = photo ? PHOTOS[photo] : undefined;
  return {
    id,
    name,
    description,
    quantity,
    categoryId: CATEGORY_IDS[category] ?? null,
    categoryName: category,
    locationId,
    favorite,
    tags,
    photos: source ? [{ id: `${id}-photo`, url: Asset.fromModule(source).uri, key: `${id}-photo`, width: 640, height: 640 }] : [],
    createdAt: ago(added),
    updatedAt: ago(added),
  };
}

function things(): Item[] {
  return [
    thing("sample-camera", "Film camera", "35mm with the 50mm lens and the leather strap. Two rolls of film are in the case pocket.", 1, "Electronics", "sample-box-04", ["photography", "travel"], "camera", 3 * HOUR, true),
    thing("sample-scarf", "Wool scarf", "Cream chunky knit, a gift from Grandma. Hand wash only.", 1, "Clothing", "sample-box-04", ["winter"], "scarf", 1 * DAY),
    thing("sample-ornaments", "Glass ornaments", "Red and gold, wrapped in tissue. Handle with care.", 24, "Keepsakes", "sample-box-04", ["holidays", "fragile"], "ornaments", 2 * DAY, true),
    thing("sample-drill", "Cordless drill", "With both batteries, the charger and the bit set.", 1, "Tools", "sample-shelf-b", ["diy"], "drill", 4 * DAY, true),
    thing("sample-boots", "Hiking boots", "Brown leather, waxed last spring. Spare laces inside.", 1, "Clothing", "sample-closet", ["outdoors", "travel"], "boots", 5 * DAY),
    thing("sample-skillet", "Cast iron skillet", "The 26 cm one. Seasoned, never in the dishwasher.", 1, "Kitchen", "sample-pan-drawer", ["cooking"], "skillet", 8 * DAY),
    thing("sample-gloves", "Ski gloves", "Black, size M.", 2, "Clothing", "sample-box-04", ["winter", "outdoors"], null, 11 * DAY),
    thing("sample-manuals", "Appliance manuals", "Washer, oven and boiler booklets with the warranty cards.", 6, "Documents", "sample-shelf-b", ["warranty"], null, 20 * DAY),
  ];
}

function locations(items: Item[]): Location[] {
  return PLACES.map((location) => ({ ...location, itemCount: items.filter((item) => item.locationId === location.id).length }));
}

function pathText(locationId: string | null): string {
  const names: string[] = [];
  for (let at = PLACES.find((l) => l.id === locationId); at; at = PLACES.find((l) => l.id === at?.parentId)) names.push(at.name);
  return names.join(" ");
}

function list(items: Item[], keep: (item: Item) => boolean): ListItemsOutput {
  return { items: items.filter(keep), hasMore: false };
}

/** The made-up answer for one of the app's reads, by the key the screen reads it under. */
export function sampleQuery(key: string): Promise<unknown> {
  const items = things();
  if (key === "home") {
    const home: GetHomeOutput = {
      displayName: "Maya Lindqvist",
      itemCount: items.length,
      locationCount: PLACES.length,
      recentItems: items.slice(0, 6),
      favorites: items.filter((item) => item.favorite),
      recentLocationIds: ["sample-box-04", "sample-shelf-b", "sample-closet"],
    };
    return Promise.resolve(home);
  }
  if (key === "locations") {
    const out: ListLocationsOutput = { locations: locations(items) };
    return Promise.resolve(out);
  }
  if (key === "categories") {
    const out: ListCategoriesOutput = {
      categories: Object.entries(CATEGORY_IDS).map(([name, id]) => ({ id, name, itemCount: items.filter((item) => item.categoryId === id).length })),
      uncategorizedCount: 0,
      tags: [...new Set(items.flatMap((item) => item.tags))].sort(),
    };
    return Promise.resolve(out);
  }
  if (key === "profile") {
    const out: GetProfileOutput = {
      displayName: "Maya Lindqvist",
      theme: "dark",
      memberSince: ago(90 * DAY),
      stats: {
        items: items.length,
        locations: PLACES.length,
        boxes: PLACES.filter((l) => l.kind === "box").length,
        photos: items.reduce((sum, item) => sum + item.photos.length, 0),
        favorites: items.filter((item) => item.favorite).length,
        categories: Object.keys(CATEGORY_IDS).length,
        tags: new Set(items.flatMap((item) => item.tags)).size,
      },
    };
    return Promise.resolve(out);
  }
  if (key.startsWith("item:")) {
    const found = items.find((item) => item.id === key.slice(5));
    return found ? Promise.resolve(found) : Promise.reject(new Error("No such sample item"));
  }
  if (key.startsWith("items:location:")) {
    const id = key.slice("items:location:".length);
    return Promise.resolve(list(items, (item) => item.locationId === id));
  }
  if (key.startsWith("items:unplaced")) return Promise.resolve(list(items, () => false));
  if (key.startsWith("items:list:")) {
    let filter: { categoryId?: string; unplaced?: boolean; uncategorized?: boolean; favorite?: boolean } = {};
    try {
      filter = JSON.parse(key.slice("items:list:".length)) as typeof filter;
    } catch {
      // Every item.
    }
    return Promise.resolve(
      list(
        items,
        (item) =>
          !filter.unplaced &&
          !filter.uncategorized &&
          (!filter.categoryId || item.categoryId === filter.categoryId) &&
          (!filter.favorite || item.favorite),
      ),
    );
  }
  if (key.startsWith("search:")) {
    const term = key.slice(7).toLowerCase();
    return Promise.resolve(
      list(items, (item) =>
        [item.name, item.description, item.categoryName ?? "", item.tags.join(" "), pathText(item.locationId)].join(" ").toLowerCase().includes(term),
      ),
    );
  }
  return Promise.resolve(list(items, () => true));
}
