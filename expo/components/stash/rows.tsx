import { Image } from "expo-image";
import { router } from "expo-router";
import {
  Archive,
  ChevronRight,
  DoorClosed,
  DoorOpen,
  Heart,
  House,
  Inbox,
  type LucideIcon,
  MapPin,
  Package,
  Rows3,
} from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { GetItemOutput, ListLocationsOutput } from "@/lib/api.gen";
import { kindLabel, plural } from "@/lib/stash";
import { hairline, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type Item = GetItemOutput;
export type Location = ListLocationsOutput["locations"][number];

const KIND_ICON: Record<string, LucideIcon> = {
  home: House,
  room: DoorOpen,
  cabinet: Archive,
  closet: DoorClosed,
  shelf: Rows3,
  drawer: Inbox,
  box: Package,
};

export function kindIcon(kind: string): LucideIcon {
  return KIND_ICON[kind] ?? MapPin;
}

/** A photo of a thing with a faint edge so it never bleeds into the ground; a quiet mark when there is none yet. */
export function Photo({ item, size, radius = 14 }: { item: Pick<Item, "photos" | "name">; size: number; radius?: number }) {
  const c = useThemeColors();
  const photo = item.photos[0];
  return (
    <View
      className="items-center justify-center overflow-hidden bg-secondary"
      style={{ width: size, height: size, borderRadius: radius, borderWidth: hairline, borderColor: c.border }}
    >
      {photo ? (
        <Image
          source={{ uri: photo.url, cacheKey: photo.key }}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={200}
          accessibilityLabel={`Photo of ${item.name}`}
        />
      ) : (
        <Package size={Math.round(size * 0.34)} color={c.mutedForeground} strokeWidth={1.4} />
      )}
    </View>
  );
}

/** Where a thing is, as a catalogue line: Bedroom → Closet → Box 04. */
export function PathLine({ path, className, lines = 1 }: { path: string; className?: string; lines?: number }) {
  const c = useThemeColors();
  return (
    <View className={cn("flex-row items-start gap-inline", className)}>
      <MapPin size={13} style={{ marginTop: 3 }} color={path ? c.link : c.mutedForeground} strokeWidth={1.8} />
      <Text numberOfLines={lines} className={cn("flex-1 text-[13px] leading-[18px]", path ? "text-link" : "text-muted-foreground")}>
        {path || "Not placed yet"}
      </Text>
    </View>
  );
}

export function ItemRow({ item, path, last }: { item: Item; path: string; last?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${path || "not placed yet"}`}
      onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })}
      className="flex-row items-center gap-item px-margin active:bg-secondary"
    >
      <View className="py-stack">
        <Photo item={item} size={60} />
      </View>
      <View
        className={cn("min-h-[76px] flex-1 flex-row items-center gap-stack py-stack", !last && "border-b-hairline border-border")}
      >
        <View className="flex-1 gap-inline">
          <Text className="text-[17px] font-medium leading-[22px] text-foreground">{item.name}</Text>
          <PathLine path={path} lines={2} />
        </View>
        <View className="items-end gap-inline">
          {item.categoryName ? <Text className="text-[13px] text-muted-foreground">{item.categoryName}</Text> : null}
          {item.favorite ? <Heart size={14} color={c.accent} fill={c.accent} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ItemCard({ item, path, width = 148 }: { item: Item; path: string; width?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${path || "not placed yet"}`}
      onPress={() => router.push({ pathname: "/item/[id]", params: { id: item.id } })}
      className="gap-stack active:opacity-80"
      style={{ width }}
    >
      <Photo item={item} size={width} radius={18} />
      <View className="gap-inline">
        <Text numberOfLines={2} className="text-[15px] font-medium leading-[20px] text-foreground">
          {item.name}
        </Text>
        <PathLine path={path} lines={3} />
      </View>
    </Pressable>
  );
}

export function LocationRow({
  location,
  childCount,
  detail,
  last,
  onPress,
}: {
  location: Location;
  childCount?: number;
  detail?: string;
  last?: boolean;
  onPress?: () => void;
}) {
  const c = useThemeColors();
  const Icon = kindIcon(location.kind);
  const inside = [
    childCount ? plural(childCount, "place") : "",
    location.itemCount > 0 || !childCount ? plural(location.itemCount, "item") : "",
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${location.name}, ${kindLabel(location.kind)}, ${inside.join(", ")}`}
      onPress={onPress ?? (() => router.push({ pathname: "/location/[id]", params: { id: location.id } }))}
      className="flex-row items-center gap-item px-margin active:bg-secondary"
    >
      <View className="h-[44px] w-[44px] items-center justify-center rounded-control bg-secondary">
        <Icon size={20} color={location.kind === "box" ? c.accent : c.foreground} strokeWidth={1.6} />
      </View>
      <View className={cn("min-h-[68px] flex-1 flex-row items-center gap-stack py-stack", !last && "border-b-hairline border-border")}>
        <View className="flex-1 gap-inline">
          <Text className="text-[17px] font-medium leading-[22px] text-foreground">{location.name}</Text>
          <Text numberOfLines={1} className="text-[13px] text-muted-foreground">
            {detail ?? kindLabel(location.kind)}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground">{inside[inside.length - 1]}</Text>
        <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
      </View>
    </Pressable>
  );
}
