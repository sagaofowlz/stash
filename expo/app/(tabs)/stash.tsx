import { router } from "expo-router";
import { ChevronRight, FolderPlus, Layers, MapPinOff, Plus, Tag, Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { useCategories, useLocations } from "@/components/stash/data";
import { type Item, ItemRow, type Location, LocationRow } from "@/components/stash/rows";
import { Btn, Dialog, Display, Empty, ErrorState, IconBtn, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createCategory, deleteCategory, listItems, type ListCategoriesOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { failureMessage, invalidate, useQuery } from "@/lib/query";
import { plural } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type View3 = "places" | "categories" | "items";
type Category = ListCategoriesOutput["categories"][number];
type Row =
  | { type: "location"; key: string; location: Location; childCount: number; last: boolean }
  | { type: "category"; key: string; category: Category; last: boolean }
  | { type: "link"; key: string; label: string; detail: string; icon: "unplaced" | "uncategorized"; params: Record<string, string> }
  | { type: "item"; key: string; item: Item; last: boolean };

export default function MyStash() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [view, setView] = useState<View3>("places");
  const locations = useLocations();
  const categories = useCategories();
  const items = useQuery(view === "items" ? "items:all" : null, () => listItems({ limit: 30 }));
  const unplaced = useQuery("items:unplaced:peek", () => listItems({ unplaced: true, limit: 1 }));
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const rows = useMemo<Row[]>(() => {
    if (view === "places") {
      const top = locations.index.childrenOf.get(null) ?? [];
      const out: Row[] = top.map((location, i) => ({
        type: "location",
        key: location.id,
        location,
        childCount: locations.index.childrenOf.get(location.id)?.length ?? 0,
        last: i === top.length - 1,
      }));
      if ((unplaced.data?.items.length ?? 0) > 0) {
        out.push({
          type: "link",
          key: "unplaced",
          label: "Not placed yet",
          detail: "Items without a storage location",
          icon: "unplaced",
          params: { title: "Not placed yet", unplaced: "1" },
        });
      }
      return out;
    }
    if (view === "categories") {
      const list = categories.data?.categories ?? [];
      const out: Row[] = list.map((category, i) => ({ type: "category", key: category.id, category, last: i === list.length - 1 }));
      if ((categories.data?.uncategorizedCount ?? 0) > 0) {
        out.push({
          type: "link",
          key: "uncategorized",
          label: "Uncategorized",
          detail: plural(categories.data?.uncategorizedCount ?? 0, "item"),
          icon: "uncategorized",
          params: { title: "Uncategorized", uncategorized: "1" },
        });
      }
      return out;
    }
    const list = items.data?.items ?? [];
    return list.map((item, i) => ({ type: "item", key: item.id, item, last: i === list.length - 1 }));
  }, [view, locations.index, categories.data, items.data, unplaced.data]);

  const active = view === "places" ? locations : view === "categories" ? categories : items;

  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name) {
      setCategoryError("Give the category a name.");
      return;
    }
    setAdding(true);
    setCategoryError(undefined);
    try {
      await createCategory({ name });
      setNewCategory("");
      invalidate("categories");
      toast.show({ message: `${name} added` });
    } catch (error) {
      setCategoryError(failureMessage(error, "Couldn't add the category. Try again."));
    } finally {
      setAdding(false);
    }
  };

  const removeCategory = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await deleteCategory({ id: removing.id });
      invalidate("categories", "items", "home");
      toast.show({ message: `${removing.name} deleted` });
      setRemoving(null);
    } catch (error) {
      toast.show({ message: failureMessage(error, "Couldn't delete the category") });
    } finally {
      setRemoveBusy(false);
    }
  };

  const header = (
    <View className="gap-inset pb-inset">
      <View className="flex-row items-center px-margin">
        <View className="flex-1">
          <Display size={34}>My Stash</Display>
        </View>
        <IconBtn
          icon={FolderPlus}
          label="New location"
          filled
          onPress={() => router.push("/location/form")}
          className="mr-stack"
        />
        <IconBtn icon={Plus} label="Add item" filled onPress={() => router.push("/item/form")} />
      </View>
      <View className="px-margin">
        <SegmentedControl<View3>
          value={view}
          onChange={setView}
          options={[
            { label: "Places", value: "places" },
            { label: "Categories", value: "categories" },
            { label: "All items", value: "items" },
          ]}
        />
      </View>
      {active.failed ? <ErrorState what={view === "items" ? "your items" : `your ${view}`} onRetry={active.refetch} /> : null}
      {active.loading ? <RowsSkeleton /> : null}
    </View>
  );

  const empty =
    active.loading || active.failed ? undefined : view === "places" ? (
      <Empty
        icon={FolderPlus}
        title="No locations yet"
        body="Add a home or a room first, then the closets, shelves and boxes inside it."
        action={{ label: "New location", onPress: () => router.push("/location/form"), icon: Plus }}
      />
    ) : view === "items" ? (
      <Empty
        icon={Layers}
        title="No items yet"
        body="Photograph something you own and say where it lives."
        action={{ label: "Add item", onPress: () => router.push("/item/form"), icon: Plus }}
      />
    ) : (
      <Empty icon={Tag} title="No categories yet" body="Add one below to group your belongings." />
    );

  const footer =
    view === "categories" && !categories.loading && !categories.failed ? (
      <View className="mt-group gap-stack px-margin">
        <Text className="text-[13px] font-medium text-muted-foreground">New category</Text>
        <View className="flex-row gap-stack">
          <TextInput
            accessibilityLabel="New category name"
            value={newCategory}
            onChangeText={setNewCategory}
            placeholder="Such as Camping"
            placeholderTextColor={c.mutedForeground}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={addCategory}
            className={cn(
              "min-h-[52px] flex-1 rounded-control border-hairline bg-input px-inset text-[17px] text-foreground",
              categoryError ? "border-destructive" : "border-border",
            )}
          />
          <Btn label="Add" tone="quiet" onPress={addCategory} busy={adding} />
        </View>
        {categoryError ? <Text className="text-[13px] text-destructive">{categoryError}</Text> : null}
      </View>
    ) : view === "items" && items.data?.hasMore ? (
      <View className="mt-inset px-margin">
        <Btn
          label="See all items"
          tone="quiet"
          compact
          onPress={() => router.push({ pathname: "/items", params: { title: "All items" } })}
        />
      </View>
    ) : undefined;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        data={active.loading || active.failed ? [] : rows}
        keyExtractor={(row) => row.key}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={active.refreshing}
            onRefresh={() => {
              active.refresh();
              unplaced.refetch();
            }}
          />
        }
        contentContainerStyle={{ ...readable, paddingTop: insets.top + space.inset, paddingBottom: space.pause, flexGrow: 1 }}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        renderItem={({ item: row }) => {
          if (row.type === "location") {
            return <LocationRow location={row.location} childCount={row.childCount} last={row.last} />;
          }
          if (row.type === "item") {
            return <ItemRow item={row.item} path={locations.pathFor(row.item.locationId)} last={row.last} />;
          }
          if (row.type === "category") {
            return (
              <View className="flex-row items-center px-margin">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${row.category.name}, ${plural(row.category.itemCount, "item")}`}
                  onPress={() =>
                    router.push({ pathname: "/items", params: { title: row.category.name, categoryId: row.category.id } })
                  }
                  className={cn(
                    "min-h-[60px] flex-1 flex-row items-center gap-item active:opacity-70",
                    !row.last && "border-b-hairline border-border",
                  )}
                >
                  <Text className="flex-1 text-[17px] font-medium text-foreground">{row.category.name}</Text>
                  <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {row.category.itemCount}
                  </Text>
                  <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
                </Pressable>
                <IconBtn
                  icon={Trash2}
                  label={`Delete ${row.category.name}`}
                  color={c.mutedForeground}
                  onPress={() => setRemoving(row.category)}
                  className="ml-stack"
                />
              </View>
            );
          }
          const Icon = row.icon === "unplaced" ? MapPinOff : Tag;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/items", params: row.params })}
              className="mt-inset flex-row items-center gap-item px-margin active:bg-secondary"
            >
              <View className="h-[44px] w-[44px] items-center justify-center rounded-control bg-secondary">
                <Icon size={20} color={c.mutedForeground} strokeWidth={1.6} />
              </View>
              <View className="min-h-[68px] flex-1 justify-center gap-inline">
                <Text className="text-[17px] font-medium text-foreground">{row.label}</Text>
                <Text className="text-[13px] text-muted-foreground">{row.detail}</Text>
              </View>
              <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
            </Pressable>
          );
        }}
      />
      <Dialog
        visible={removing !== null}
        title={`Delete ${removing?.name ?? "category"}?`}
        message={
          removing && removing.itemCount > 0
            ? `${plural(removing.itemCount, "item")} will stay in your stash, without a category.`
            : "No items use this category."
        }
        onClose={() => setRemoving(null)}
        actions={[
          { label: "Delete category", tone: "danger", onPress: removeCategory, busy: removeBusy },
          { label: "Cancel", onPress: () => setRemoving(null) },
        ]}
      />
    </KeyboardAvoidingView>
  );
}
