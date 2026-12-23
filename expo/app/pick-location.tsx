import { router, useLocalSearchParams } from "expo-router";
import { Check, FolderPlus, MapPinOff, Search } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocations } from "@/components/stash/data";
import { kindIcon, type Location } from "@/components/stash/rows";
import { Btn, ErrorState, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { deliverLocationChoice } from "@/lib/picker";
import { canMoveInto, kindLabel } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Row = { location: Location; depth: number; allowed: boolean };

export default function PickLocation() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  // `movingId` is set when a location is being moved: it can't go inside itself.
  const { current, movingId } = useLocalSearchParams<{ current?: string; movingId?: string }>();
  const { index, locations, loading, failed, refetch } = useLocations();
  const [filter, setFilter] = useState("");

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const walk = (parent: string | null, depth: number) => {
      for (const location of index.childrenOf.get(parent) ?? []) {
        if (location.id !== movingId) {
          out.push({ location, depth, allowed: movingId ? canMoveInto(index, movingId, location.id) : true });
        }
        walk(location.id, depth + 1);
      }
    };
    walk(null, 0);
    const needle = filter.trim().toLowerCase();
    return needle ? out.filter((row) => row.location.name.toLowerCase().includes(needle)).map((row) => ({ ...row, depth: 0 })) : out;
  }, [index, movingId, filter]);

  const choose = (id: string | null) => {
    deliverLocationChoice(id);
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        data={loading || failed ? [] : rows}
        keyExtractor={(row) => row.location.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        ListHeaderComponent={
          <View className="gap-stack pb-stack pt-stack">
            {locations.length > 8 ? (
              <View className="mx-margin min-h-[48px] flex-row items-center gap-stack rounded-control border-hairline border-border bg-input px-inset">
                <Search size={16} color={c.mutedForeground} strokeWidth={1.8} />
                <TextInput
                  accessibilityLabel="Filter locations"
                  value={filter}
                  onChangeText={setFilter}
                  placeholder="Filter locations"
                  placeholderTextColor={c.mutedForeground}
                  autoCorrect={false}
                  className="min-h-[48px] flex-1 text-[17px] text-foreground"
                />
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: !current }}
              onPress={() => choose(null)}
              className="min-h-[56px] flex-row items-center gap-item px-margin active:bg-secondary"
            >
              <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
                <MapPinOff size={18} color={c.mutedForeground} strokeWidth={1.6} />
              </View>
              <Text className="flex-1 text-[17px] text-foreground">{movingId ? "Top level" : "No location"}</Text>
              {!current ? <Check size={20} color={c.link} strokeWidth={2} /> : null}
            </Pressable>
            {loading ? <RowsSkeleton /> : null}
            {failed ? <ErrorState what="your locations" onRetry={refetch} /> : null}
          </View>
        }
        renderItem={({ item: row }) => {
          const Icon = kindIcon(row.location.kind);
          const selected = row.location.id === current;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: !row.allowed }}
              accessibilityLabel={`${row.location.name}, ${kindLabel(row.location.kind)}`}
              disabled={!row.allowed}
              onPress={() => choose(row.location.id)}
              className={cn("min-h-[56px] flex-row items-center gap-item pr-margin active:bg-secondary", !row.allowed && "opacity-40")}
              style={{ paddingLeft: space.margin + Math.min(row.depth, 6) * 20 }}
            >
              <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
                <Icon size={18} color={row.location.kind === "box" ? c.accent : c.foreground} strokeWidth={1.6} />
              </View>
              <View className="flex-1">
                <Text className="text-[17px] text-foreground">{row.location.name}</Text>
                <Text className="text-[13px] text-muted-foreground">{kindLabel(row.location.kind)}</Text>
              </View>
              {selected ? <Check size={20} color={c.link} strokeWidth={2} /> : null}
            </Pressable>
          );
        }}
        ListFooterComponent={
          loading || failed ? undefined : (
            <View className="mt-inset gap-stack px-margin">
              {rows.length === 0 ? (
                <Text className="text-[15px] leading-[22px] text-muted-foreground">
                  {filter.trim() ? "No location has that name." : "You haven't created any locations yet."}
                </Text>
              ) : null}
              <Btn
                label="New location"
                tone="quiet"
                icon={FolderPlus}
                onPress={() => router.push("/location/form")}
              />
            </View>
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
