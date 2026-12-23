import { router } from "expo-router";
import { Boxes, FolderPlus, Plus, ScanLine, type LucideIcon } from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocations } from "@/components/stash/data";
import { type Item, ItemCard, LocationRow } from "@/components/stash/rows";
import { Avatar, Btn, Display, ErrorState, SectionTitle, Skeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { getHome } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useQuery } from "@/lib/query";
import { useAuth } from "@/lib/session";
import { greeting, initials, kindLabel, pathLabel, timeAgo } from "@/lib/stash";
import { fonts, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

function Figure({ value, unit, onPress }: { value: number; unit: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${value} ${unit}`}
      onPress={onPress}
      className="min-h-[44px] flex-1 active:opacity-70"
    >
      <View className="flex-row items-baseline gap-stack">
        <RNText
          className="text-foreground"
          style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 54, fontVariant: ["tabular-nums"], letterSpacing: -1 }}
        >
          {value}
        </RNText>
        <Text className="text-[15px] text-muted-foreground">{unit}</Text>
      </View>
    </Pressable>
  );
}

function QuickAction({ icon: Icon, label, primary, onPress }: { icon: LucideIcon; label: string; primary?: boolean; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        "min-h-[84px] flex-1 justify-between rounded-card p-item active:opacity-80",
        primary ? "bg-primary" : "border-hairline border-border bg-card",
      )}
    >
      <Icon size={22} color={primary ? c.primaryForeground : c.accent} strokeWidth={1.7} />
      <Text className={cn("text-[15px] font-semibold", primary ? "text-primary-foreground" : "text-foreground")}>{label}</Text>
    </Pressable>
  );
}

function Shelf({ items, pathFor }: { items: Item[]; pathFor: (id: string | null) => string }) {
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.item }}
      renderItem={({ item }) => <ItemCard item={item} path={pathFor(item.locationId)} />}
    />
  );
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const home = useQuery("home", getHome);
  const { index, locations, loading: locationsLoading } = useLocations();
  const pathFor = (id: string | null) => pathLabel(index, id);
  const data = home.data;
  const name = data?.displayName || (session?.user.user_metadata["display_name"] as string | undefined) || "";
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const recentLocations = (data?.recentLocationIds ?? []).flatMap((id) => index.byId.get(id) ?? []);
  const isNew = data !== undefined && data.itemCount === 0 && data.locationCount === 0;

  return (
    <ScrollView
      className="flex-1 bg-background"
      refreshControl={<RefreshControl refreshing={home.refreshing} onRefresh={home.refresh} />}
      contentContainerStyle={{ ...readable, paddingTop: insets.top + space.inset, paddingBottom: space.pause }}
    >
      <View className="flex-row items-center gap-item px-margin">
        <View className="flex-1">
          <Text className="text-[15px] text-muted-foreground">{greeting(new Date())}</Text>
          <Display size={28}>{firstName || "Your stash"}</Display>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          onPress={() => router.navigate("/profile")}
          className="active:opacity-80"
        >
          <Avatar text={initials(name, session?.user.email)} />
        </Pressable>
      </View>

      {home.failed ? (
        <ErrorState what="your stash" onRetry={home.refetch} />
      ) : (
        <>
          <View className="mt-group flex-row px-margin">
            {data ? (
              <>
                <Figure value={data.itemCount} unit={data.itemCount === 1 ? "item" : "items"} onPress={() => router.navigate("/stash")} />
                <Figure
                  value={data.locationCount}
                  unit={data.locationCount === 1 ? "location" : "locations"}
                  onPress={() => router.navigate("/stash")}
                />
              </>
            ) : (
              <Skeleton className="h-[54px] w-2/3" />
            )}
          </View>

          <View className="mt-inset flex-row gap-item px-margin">
            <QuickAction icon={Plus} label="Add item" primary onPress={() => router.push("/item/form")} />
            <QuickAction icon={FolderPlus} label="New location" onPress={() => router.push("/location/form")} />
            <QuickAction icon={ScanLine} label="Scan label" onPress={() => router.navigate("/scan")} />
          </View>

          {isNew ? (
            <View className="mx-margin mt-group gap-item rounded-hero border-hairline border-border bg-card p-margin">
              <Boxes size={28} color="#a34b60" strokeWidth={1.5} />
              <Display size={22}>Nothing filed yet</Display>
              <Text className="text-[15px] leading-[22px] text-muted-foreground">
                Start with a place, such as a room, a closet or a box. Then photograph what you keep in it, and Stash will
                remember where it is.
              </Text>
              <Btn label="Create your first location" compact onPress={() => router.push("/location/form")} className="mt-stack" />
            </View>
          ) : null}

          {!data ? (
            <View className="mt-group flex-row gap-item px-margin">
              <Skeleton className="h-[148px] w-[148px] rounded-card" />
              <Skeleton className="h-[148px] w-[148px] rounded-card" />
              <Skeleton className="h-[148px] w-[148px] rounded-card" />
            </View>
          ) : null}

          {data && data.recentItems.length > 0 ? (
            <View className="mt-group">
              <SectionTitle action={{ label: "See all", onPress: () => router.push({ pathname: "/items", params: { title: "All items" } }) }}>
                Recently added
              </SectionTitle>
              <Shelf items={data.recentItems} pathFor={pathFor} />
            </View>
          ) : null}

          {data && !isNew ? (
            <View className="mt-group">
              <SectionTitle>Recently opened</SectionTitle>
              {recentLocations.length > 0 ? (
                recentLocations.map((location, i) => (
                  <LocationRow
                    key={location.id}
                    location={location}
                    last={i === recentLocations.length - 1}
                    detail={`${kindLabel(location.kind)}, opened ${location.lastOpenedAt ? timeAgo(location.lastOpenedAt) : "recently"}`}
                  />
                ))
              ) : (
                <Text className="px-margin text-[15px] leading-[22px] text-muted-foreground">
                  {locationsLoading && locations.length === 0
                    ? "Loading your locations…"
                    : "Boxes and shelves you open or scan will be listed here."}
                </Text>
              )}
            </View>
          ) : null}

          {data && !isNew ? (
            <View className="mt-group">
              <SectionTitle
                {...(data.favorites.length > 0
                  ? {
                      action: {
                        label: "See all",
                        onPress: () => router.push({ pathname: "/items", params: { title: "Favorites", favorite: "1" } }),
                      },
                    }
                  : {})}
              >
                Favorites
              </SectionTitle>
              {data.favorites.length > 0 ? (
                <Shelf items={data.favorites} pathFor={pathFor} />
              ) : (
                <Text className="px-margin text-[15px] leading-[22px] text-muted-foreground">
                  Tap the heart on an item you reach for often to keep it here.
                </Text>
              )}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
