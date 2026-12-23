import { router, Stack, useLocalSearchParams } from "expo-router";
import { Layers, Plus } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocations } from "@/components/stash/data";
import { type Item, ItemRow } from "@/components/stash/rows";
import { Empty, ErrorState, RowsSkeleton } from "@/components/stash/ui";
import { listItems, type ListItemsInput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useQuery } from "@/lib/query";
import { space, useThemeColors } from "@/lib/theme";

const PAGE = 30;

export default function Items() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ title?: string; categoryId?: string; unplaced?: string; uncategorized?: string; favorite?: string }>();
  const filter: ListItemsInput = {
    ...(params.categoryId ? { categoryId: params.categoryId } : {}),
    ...(params.unplaced ? { unplaced: true } : {}),
    ...(params.uncategorized ? { uncategorized: true } : {}),
    ...(params.favorite ? { favorite: true } : {}),
  };
  const key = `items:list:${JSON.stringify(filter)}`;
  const first = useQuery(key, () => listItems({ ...filter, limit: PAGE }));
  const { pathFor } = useLocations();
  const [more, setMore] = useState<Item[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loading = useRef(false);

  // A fresh first page starts the list over, so nothing is shown twice.
  useEffect(() => {
    if (!first.data) return;
    setMore([]);
    setHasMore(first.data.hasMore);
  }, [first.data]);

  const items = [...(first.data?.items ?? []), ...more];

  const loadMore = async () => {
    if (!hasMore || loading.current || !first.data) return;
    loading.current = true;
    setLoadingMore(true);
    try {
      const next = await listItems({ ...filter, limit: PAGE, offset: items.length });
      const seen = new Set(items.map((i) => i.id));
      setMore((current) => [...current, ...next.items.filter((i) => !seen.has(i.id))]);
      setHasMore(next.hasMore && next.items.length > 0);
    } catch {
      setHasMore(false);
    } finally {
      loading.current = false;
      setLoadingMore(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: params.title ?? "Items" }} />
      <FlatList
        className="flex-1 bg-background"
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={first.refreshing} onRefresh={first.refresh} />}
        contentContainerStyle={{ ...readable, paddingTop: space.stack, paddingBottom: insets.bottom + space.group, flexGrow: 1 }}
        onEndReachedThreshold={0.5}
        onEndReached={() => void loadMore()}
        renderItem={({ item, index }) => <ItemRow item={item} path={pathFor(item.locationId)} last={index === items.length - 1} />}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={c.mutedForeground} style={{ marginTop: space.inset }} /> : undefined}
        ListEmptyComponent={
          first.failed ? (
            <ErrorState what="these items" onRetry={first.refetch} />
          ) : first.loading ? (
            <RowsSkeleton />
          ) : (
            <Empty
              icon={Layers}
              title="Nothing here yet"
              body={params.favorite ? "Tap the heart on an item to keep it in your favorites." : "Items you add will be listed here."}
              action={{ label: "Add item", onPress: () => router.push("/item/form"), icon: Plus }}
            />
          )
        }
      />
    </>
  );
}
