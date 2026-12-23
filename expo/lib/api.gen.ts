// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddItemPhotoInput {
  id: string;
  base64: string;
  width: number;
  height: number;
  replacePhotoId?: string;
}
export interface AddItemPhotoOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function addItemPhoto(input: AddItemPhotoInput): Promise<AddItemPhotoOutput> {
  const { id, ...rest } = input;
  return api.post<AddItemPhotoOutput>(`/api/public/items/${encodeURIComponent(String(id))}/photos`, rest);
}

export interface CreateCategoryInput {
  name: string;
}
export interface CreateCategoryOutput {
  id: string;
  name: string;
  itemCount: number;
}
export function createCategory(input: CreateCategoryInput): Promise<CreateCategoryOutput> {
  return api.post<CreateCategoryOutput>(`/api/public/categories`, input);
}

export interface CreateItemInput {
  name: string;
  description?: string;
  quantity?: number;
  categoryId?: string | null;
  locationId?: string | null;
  /**
   * @maxItems 12
   */
  tags?: string[];
  favorite?: boolean;
}
export interface CreateItemOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function createItem(input: CreateItemInput): Promise<CreateItemOutput> {
  return api.post<CreateItemOutput>(`/api/public/items`, input);
}

export interface CreateLocationInput {
  name: string;
  kind: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box";
  note?: string;
  parentId?: string | null;
}
export interface CreateLocationOutput {
  id: string;
  parentId: string | null;
  kind: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box" | "__unknown__";
  name: string;
  note: string;
  qrToken: string;
  itemCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
}
export function createLocation(input: CreateLocationInput): Promise<CreateLocationOutput> {
  return api.post<CreateLocationOutput>(`/api/public/locations`, input).then((data) => _knownEnums(data, {"props":{"kind":{"enum":["home","room","cabinet","closet","shelf","drawer","box"]}}}) as CreateLocationOutput);
}

export interface DeleteAccountOutput {
  deleted: true | "__unknown__";
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteAccountOutput);
}

export interface DeleteCategoryInput {
  id: string;
}
export interface DeleteCategoryOutput {
  deleted: true | "__unknown__";
}
export function deleteCategory(input: DeleteCategoryInput): Promise<DeleteCategoryOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteCategoryOutput>(`/api/public/categories/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteCategoryOutput);
}

export interface DeleteItemInput {
  id: string;
}
export interface DeleteItemOutput {
  deleted: true | "__unknown__";
}
export function deleteItem(input: DeleteItemInput): Promise<DeleteItemOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteItemOutput);
}

export interface DeleteItemPhotoInput {
  id: string;
}
export interface DeleteItemPhotoOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function deleteItemPhoto(input: DeleteItemPhotoInput): Promise<DeleteItemPhotoOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteItemPhotoOutput>(`/api/public/photos/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteLocationInput {
  id: string;
  contents: "keep" | "delete";
}
export interface DeleteLocationOutput {
  deleted: true | "__unknown__";
  movedToId: string | null;
}
export function deleteLocation(input: DeleteLocationInput): Promise<DeleteLocationOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteLocationOutput>(`/api/public/locations/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteLocationOutput);
}

export interface DuplicateItemInput {
  id: string;
}
export interface DuplicateItemOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function duplicateItem(input: DuplicateItemInput): Promise<DuplicateItemOutput> {
  const { id, ...rest } = input;
  return api.post<DuplicateItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}/duplicate`, rest);
}

export interface ExportDataOutput {
  exportedAt: string;
  locations: {
    path: string;
    kind: string;
    note: string;
    labelCode: string;
  }[];
  items: {
    name: string;
    description: string;
    quantity: number;
    category: string;
    location: string;
    tags: string[];
    favorite: boolean;
    photos: number;
    addedAt: string;
  }[];
}
export function exportData(): Promise<ExportDataOutput> {
  return api.get<ExportDataOutput>(`/api/public/export`);
}

export interface GetAppLinksOutput {
  resetPasswordUrl: string;
  emailConfirmedUrl: string;
  privacyUrl: string;
}
export function getAppLinks(): Promise<GetAppLinksOutput> {
  return api.get<GetAppLinksOutput>(`/api/public/links`);
}

export interface GetHomeOutput {
  displayName: string;
  itemCount: number;
  locationCount: number;
  recentItems: {
    id: string;
    name: string;
    description: string;
    quantity: number;
    categoryId: string | null;
    categoryName: string | null;
    locationId: string | null;
    favorite: boolean;
    tags: string[];
    photos: {
      id: string;
      url: string;
      key: string;
      width: number;
      height: number;
    }[];
    createdAt: string;
    updatedAt: string;
  }[];
  favorites: {
    id: string;
    name: string;
    description: string;
    quantity: number;
    categoryId: string | null;
    categoryName: string | null;
    locationId: string | null;
    favorite: boolean;
    tags: string[];
    photos: {
      id: string;
      url: string;
      key: string;
      width: number;
      height: number;
    }[];
    createdAt: string;
    updatedAt: string;
  }[];
  recentLocationIds: string[];
}
export function getHome(): Promise<GetHomeOutput> {
  return api.get<GetHomeOutput>(`/api/public/home`);
}

export interface GetItemInput {
  id: string;
}
export interface GetItemOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function getItem(input: GetItemInput): Promise<GetItemOutput> {
  const { id, ...rest } = input;
  return api.get<GetItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetProfileOutput {
  displayName: string;
  theme: "dark" | "light" | "__unknown__";
  memberSince: string;
  stats: {
    items: number;
    locations: number;
    boxes: number;
    photos: number;
    favorites: number;
    categories: number;
    tags: number;
  };
}
export function getProfile(): Promise<GetProfileOutput> {
  return api.get<GetProfileOutput>(`/api/public/profile`).then((data) => _knownEnums(data, {"props":{"theme":{"enum":["dark","light"]}}}) as GetProfileOutput);
}

export interface ListCategoriesOutput {
  categories: {
    id: string;
    name: string;
    itemCount: number;
  }[];
  uncategorizedCount: number;
  tags: string[];
}
export function listCategories(): Promise<ListCategoriesOutput> {
  return api.get<ListCategoriesOutput>(`/api/public/categories`);
}

export interface ListItemsInput {
  q?: string;
  categoryId?: string;
  uncategorized?: boolean;
  locationId?: string;
  unplaced?: boolean;
  favorite?: boolean;
  limit?: number;
  offset?: number;
}
export interface ListItemsOutput {
  items: {
    id: string;
    name: string;
    description: string;
    quantity: number;
    categoryId: string | null;
    categoryName: string | null;
    locationId: string | null;
    favorite: boolean;
    tags: string[];
    photos: {
      id: string;
      url: string;
      key: string;
      width: number;
      height: number;
    }[];
    createdAt: string;
    updatedAt: string;
  }[];
  hasMore: boolean;
}
export function listItems(input: ListItemsInput = {}): Promise<ListItemsOutput> {
  return api.get<ListItemsOutput>(`/api/public/items` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListLocationsOutput {
  locations: {
    id: string;
    parentId: string | null;
    kind: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box" | "__unknown__";
    name: string;
    note: string;
    qrToken: string;
    itemCount: number;
    lastOpenedAt: string | null;
    createdAt: string;
  }[];
}
export function listLocations(): Promise<ListLocationsOutput> {
  return api.get<ListLocationsOutput>(`/api/public/locations`).then((data) => _knownEnums(data, {"props":{"locations":{"items":{"props":{"kind":{"enum":["home","room","cabinet","closet","shelf","drawer","box"]}}}}}}) as ListLocationsOutput);
}

export interface MarkLocationOpenedInput {
  id: string;
}
export interface MarkLocationOpenedOutput {
  openedAt: string;
}
export function markLocationOpened(input: MarkLocationOpenedInput): Promise<MarkLocationOpenedOutput> {
  const { id, ...rest } = input;
  return api.post<MarkLocationOpenedOutput>(`/api/public/locations/${encodeURIComponent(String(id))}/open`, rest);
}

export interface RegenerateLocationQrInput {
  id: string;
}
export interface RegenerateLocationQrOutput {
  id: string;
  parentId: string | null;
  kind: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box" | "__unknown__";
  name: string;
  note: string;
  qrToken: string;
  itemCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
}
export function regenerateLocationQr(input: RegenerateLocationQrInput): Promise<RegenerateLocationQrOutput> {
  const { id, ...rest } = input;
  return api.post<RegenerateLocationQrOutput>(`/api/public/locations/${encodeURIComponent(String(id))}/qr`, rest).then((data) => _knownEnums(data, {"props":{"kind":{"enum":["home","room","cabinet","closet","shelf","drawer","box"]}}}) as RegenerateLocationQrOutput);
}

export interface ResolveQrInput {
  code: string;
}
export interface ResolveQrOutput {
  locationId: string;
}
export function resolveQr(input: ResolveQrInput): Promise<ResolveQrOutput> {
  return api.get<ResolveQrOutput>(`/api/public/qr` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface UpdateItemInput {
  id: string;
  name?: string;
  description?: string;
  quantity?: number;
  categoryId?: string | null;
  locationId?: string | null;
  /**
   * @maxItems 12
   */
  tags?: string[];
  favorite?: boolean;
}
export interface UpdateItemOutput {
  id: string;
  name: string;
  description: string;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  locationId: string | null;
  favorite: boolean;
  tags: string[];
  photos: {
    id: string;
    url: string;
    key: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}
export function updateItem(input: UpdateItemInput): Promise<UpdateItemOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateLocationInput {
  id: string;
  name?: string;
  kind?: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box";
  note?: string;
  parentId?: string | null;
}
export interface UpdateLocationOutput {
  id: string;
  parentId: string | null;
  kind: "home" | "room" | "cabinet" | "closet" | "shelf" | "drawer" | "box" | "__unknown__";
  name: string;
  note: string;
  qrToken: string;
  itemCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
}
export function updateLocation(input: UpdateLocationInput): Promise<UpdateLocationOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateLocationOutput>(`/api/public/locations/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"kind":{"enum":["home","room","cabinet","closet","shelf","drawer","box"]}}}) as UpdateLocationOutput);
}

export interface UpdateProfileInput {
  displayName?: string;
  theme?: "dark" | "light";
}
export interface UpdateProfileOutput {
  displayName: string;
  theme: "dark" | "light" | "__unknown__";
  memberSince: string;
  stats: {
    items: number;
    locations: number;
    boxes: number;
    photos: number;
    favorites: number;
    categories: number;
    tags: number;
  };
}
export function updateProfile(input: UpdateProfileInput = {}): Promise<UpdateProfileOutput> {
  return api.patch<UpdateProfileOutput>(`/api/public/profile`, input).then((data) => _knownEnums(data, {"props":{"theme":{"enum":["dark","light"]}}}) as UpdateProfileOutput);
}
