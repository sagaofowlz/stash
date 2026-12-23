import { z } from "zod/v4";

const Timestamp = z.iso.datetime({ offset: true });

export const LOCATION_KINDS = ["home", "room", "cabinet", "closet", "shelf", "drawer", "box"] as const;
export const LocationKind = z.enum(LOCATION_KINDS);

export const Photo = z.object({
  id: z.uuid(),
  // A private link that stops working after an hour; `key` stays the same for the photo.
  url: z.string(),
  key: z.string(),
  width: z.number(),
  height: z.number(),
});

export const Item = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  quantity: z.number(),
  categoryId: z.uuid().nullable(),
  categoryName: z.string().nullable(),
  locationId: z.uuid().nullable(),
  favorite: z.boolean(),
  tags: z.array(z.string()),
  photos: z.array(Photo),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export const Location = z.object({
  id: z.uuid(),
  parentId: z.uuid().nullable(),
  kind: LocationKind,
  name: z.string(),
  note: z.string(),
  qrToken: z.string(),
  itemCount: z.number(),
  lastOpenedAt: Timestamp.nullable(),
  createdAt: Timestamp,
});

export const Category = z.object({ id: z.uuid(), name: z.string(), itemCount: z.number() });

export const ItemName = z.string().trim().min(1, "Give the item a name").max(80, "Keep the name under 80 characters");
export const ItemDescription = z.string().trim().max(1000, "Keep the description under 1000 characters");
export const Quantity = z.number().int().min(1).max(9999);
export const TagList = z.array(z.string().trim().min(1).max(30)).max(12);
export const LocationName = z.string().trim().min(1, "Give the location a name").max(60);
export const LocationNote = z.string().trim().max(500);
