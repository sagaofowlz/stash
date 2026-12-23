import { router, Stack, useLocalSearchParams } from "expo-router";
import { FolderPlus, PackageOpen, Plus, QrCode as QrIcon } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Platform, Pressable, RefreshControl, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { useLocations } from "@/components/stash/data";
import { type Item, ItemRow, kindIcon, type Location, LocationRow } from "@/components/stash/rows";
import { Btn, Dialog, Display, Empty, ErrorState, Notice, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { deleteLocation, listItems, markLocationOpened, updateLocation } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { awaitLocationChoice } from "@/lib/picker";
import { failureMessage, invalidate, useQuery } from "@/lib/query";
import { descendantIds, kindLabel, labelCode, pathOf, plural } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";

type Row =
  | { type: "heading"; key: string; title: string }
  | { type: "location"; key: string; location: Location; childCount: number; last: boolean }
  | { type: "item"; key: string; item: Item; last: boolean };

const CHANGED = ["locations", "home", "items", "search", "profile", "item:"];

export default function LocationDetail() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { index, loading, failed, refetch, refreshing, refresh, pathFor } = useLocations();
  const location = index.byId.get(id);
  const items = useQuery(`items:location:${id}`, () => listItems({ locationId: id, limit: 60 }));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<"keep" | "delete" | null>(null);
  const [deleteError, setDeleteError] = useState<string>();

  // Opening a location, by tapping it or scanning its label, puts it at the top of "Recently opened".
  const known = location !== undefined;
  useEffect(() => {
    if (!known) return;
    markLocationOpened({ id })
      .then(() => invalidate("home"))
      .catch(() => undefined);
  }, [id, known]);

  const children = index.childrenOf.get(id) ?? [];
  const inside = useMemo(() => {
    const ids = descendantIds(index, id);
    let count = location?.itemCount ?? 0;
    for (const childId of ids) count += index.byId.get(childId)?.itemCount ?? 0;
    return { places: ids.size, items: count };
  }, [index, id, location?.itemCount]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    if (children.length > 0) {
      out.push({ type: "heading", key: "h-places", title: "Inside" });
      children.forEach((child, i) =>
        out.push({
          type: "location",
          key: child.id,
          location: child,
          childCount: index.childrenOf.get(child.id)?.length ?? 0,
          last: i === children.length - 1,
        }),
      );
    }
    const list = items.data?.items ?? [];
    if (list.length > 0) {
      out.push({ type: "heading", key: "h-items", title: plural(location?.itemCount ?? list.length, "item") });
      list.forEach((item, i) => out.push({ type: "item", key: item.id, item, last: i === list.length - 1 }));
    }
    return out;
  }, [children, items.data, index, location?.itemCount]);

  if (!location) {
    return (
      <View className="flex-1 bg-background pt-inset">
        {loading ? (
          <RowsSkeleton />
        ) : failed ? (
          <ErrorState what="this location" onRetry={refetch} />
        ) : (
          <Empty
            icon={PackageOpen}
            title="This location is gone"
            body="It may have been deleted on another phone."
            action={{ label: "Back to My Stash", onPress: () => router.navigate("/stash") }}
          />
        )}
      </View>
    );
  }

  const parents = pathOf(index, location.parentId);
  const parent = parents[parents.length - 1];
  const Icon = kindIcon(location.kind);
  const hasContents = inside.items > 0 || inside.places > 0;

  const move = () => {
    awaitLocationChoice((parentId) => {
      if (parentId === location.parentId) return;
      updateLocation({ id: location.id, parentId })
        .then(() => {
          invalidate(...CHANGED);
          toast.show({ message: parentId ? `Moved into ${pathFor(parentId)}` : "Moved to the top level" });
        })
        .catch((error: unknown) => toast.show({ message: failureMessage(error, "Couldn't move the location") }));
    });
    router.push({ pathname: "/pick-location", params: { current: location.parentId ?? "", movingId: location.id } });
  };

  const remove = async (contents: "keep" | "delete") => {
    setBusy(contents);
    setDeleteError(undefined);
    try {
      await deleteLocation({ id: location.id, contents });
      invalidate(...CHANGED);
      setConfirm(false);
      toast.show({ message: `${location.name} deleted` });
      router.back();
    } catch (error) {
      setDeleteError(failureMessage(error, "Couldn't delete the location. Check your connection and try again."));
    } finally {
      setBusy(null);
    }
  };

  const keepLabel = parent ? `Move everything into ${parent.name}` : "Keep everything, without this location";
  const keepDetail = parent
    ? `Its items and the places inside it move up into ${parent.name}.`
    : "Its items stay in your stash as not placed, and the places inside it move to the top level.";

  return (
    <>
      <Stack.Screen options={{ title: kindLabel(location.kind) }} />
      <HeaderActions
        actions={[
          {
            icon: "qrcode",
            label: "QR label",
            onPress: () => router.push({ pathname: "/location/label", params: { id: location.id } }),
          },
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [
              { label: "Rename or edit", icon: "pencil", onPress: () => router.push({ pathname: "/location/form", params: { id: location.id } }) },
              { label: "Move", icon: "folder", onPress: move },
              { label: "Delete", icon: "trash", destructive: true, onPress: () => setConfirm(true) },
            ],
          },
        ]}
      />
      <FlatList
        className="flex-1 bg-background"
        data={rows}
        keyExtractor={(row) => row.key}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || items.refreshing}
            onRefresh={() => {
              refresh();
              items.refresh();
            }}
          />
        }
        contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + space.pause, flexGrow: 1 }}
        ListHeaderComponent={
          <View className="gap-inset px-margin pb-stack pt-stack">
            <View className="flex-row items-center gap-item">
              <View className="h-[52px] w-[52px] items-center justify-center rounded-card bg-secondary">
                <Icon size={24} color={c.accent} strokeWidth={1.6} />
              </View>
              <View className="flex-1">
                <Display size={28}>{location.name}</Display>
              </View>
            </View>
            {parents.length > 0 ? (
              <View className="flex-row flex-wrap items-center">
                {parents.map((p, i) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="link"
                    accessibilityLabel={`Open ${p.name}`}
                    onPress={() => router.push({ pathname: "/location/[id]", params: { id: p.id } })}
                    className="min-h-[44px] flex-row items-center active:opacity-70"
                  >
                    <Text className="text-[15px] text-link">{p.name}</Text>
                    <Text className="px-stack text-[15px] text-muted-foreground">{i === parents.length - 1 ? "→ here" : "→"}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {location.note ? <Text className="text-[15px] leading-[22px] text-muted-foreground">{location.note}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`QR label, code ${labelCode(location.qrToken)}. Open to print`}
              onPress={() => router.push({ pathname: "/location/label", params: { id: location.id } })}
              className="min-h-[56px] flex-row items-center gap-item rounded-card border-hairline border-border bg-card px-inset active:opacity-80"
            >
              <QrIcon size={20} color={c.accent} strokeWidth={1.7} />
              <Text className="flex-1 text-[15px] text-foreground">QR label</Text>
              <RNText
                className="text-muted-foreground"
                style={{ fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), fontSize: 15, letterSpacing: 1.5 }}
              >
                {labelCode(location.qrToken)}
              </RNText>
            </Pressable>
            <View className="flex-row gap-stack">
              <Btn
                label="Add item here"
                compact
                icon={Plus}
                className="flex-1"
                onPress={() => router.push({ pathname: "/item/form", params: { locationId: location.id } })}
              />
              <Btn
                label="Add a place"
                tone="quiet"
                compact
                icon={FolderPlus}
                className="flex-1"
                onPress={() => router.push({ pathname: "/location/form", params: { parentId: location.id } })}
              />
            </View>
            {items.failed ? <ErrorState what="the items here" onRetry={items.refetch} /> : null}
          </View>
        }
        ListEmptyComponent={
          items.loading ? (
            <RowsSkeleton rows={3} />
          ) : items.failed ? undefined : (
            <Empty icon={PackageOpen} title="Nothing in here yet" body={`Add the things you keep in ${location.name}, or the shelves and boxes inside it.`} />
          )
        }
        ListFooterComponent={
          items.data?.hasMore ? (
            <View className="mt-inset px-margin">
              <Text className="text-center text-[13px] text-muted-foreground">Showing the 60 newest items here. Search finds the rest.</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item: row }) => {
          if (row.type === "heading") {
            return (
              <View className="mt-inset px-margin pb-stack">
                <Display size={22}>{row.title}</Display>
              </View>
            );
          }
          if (row.type === "location") return <LocationRow location={row.location} childCount={row.childCount} last={row.last} />;
          return <ItemRow item={row.item} path={pathFor(row.item.locationId)} last={row.last} />;
        }}
      />
      <Dialog
        visible={confirm}
        title={`Delete ${location.name}?`}
        message={
          hasContents
            ? `It holds ${[inside.items > 0 ? plural(inside.items, "item") : "", inside.places > 0 ? plural(inside.places, "place") : ""].filter(Boolean).join(" and ")}. Choose what happens to them. ${keepDetail}`
            : "It's empty, so nothing else is affected. Its QR label will stop working."
        }
        onClose={() => (busy ? undefined : setConfirm(false))}
        actions={
          hasContents
            ? [
                { label: keepLabel, tone: "primary", onPress: () => void remove("keep"), busy: busy === "keep" },
                { label: "Delete everything inside too", tone: "danger", onPress: () => void remove("delete"), busy: busy === "delete" },
                { label: "Cancel", onPress: () => setConfirm(false) },
              ]
            : [
                { label: "Delete location", tone: "danger", onPress: () => void remove("keep"), busy: busy === "keep" },
                { label: "Cancel", onPress: () => setConfirm(false) },
              ]
        }
      >
        {deleteError ? <Notice>{deleteError}</Notice> : null}
      </Dialog>
    </>
  );
}
