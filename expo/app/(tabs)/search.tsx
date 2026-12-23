import { router } from "expo-router";
import { Clock, Plus, Search as SearchIcon, SearchX, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCategories, useLocations } from "@/components/stash/data";
import { ItemRow } from "@/components/stash/rows";
import { Chip, Display, Empty, ErrorState, IconBtn, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { listItems } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useQuery } from "@/lib/query";
import { clearRecentSearches, loadRecentSearches, rememberSearch } from "@/lib/recent-searches";
import { plural } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";

export default function Search() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const locations = useLocations();
  const categories = useCategories();

  useEffect(() => {
    void loadRecentSearches().then(setRecent);
  }, []);

  // Search runs a moment after the last keystroke, so typing never waits on the network.
  useEffect(() => {
    const handle = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(handle);
  }, [text]);

  const searching = term.length >= 2;
  const results = useQuery(searching ? `search:${term.toLowerCase()}` : null, () => listItems({ q: term }));
  const items = results.data?.items ?? [];

  // A search that found something is worth remembering.
  useEffect(() => {
    if (!searching || !results.data || results.data.items.length === 0) return;
    const handle = setTimeout(() => {
      void rememberSearch(term, recent).then(setRecent);
    }, 1200);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, results.data]);

  const suggestions = [
    ...(categories.data?.categories.filter((cat) => cat.itemCount > 0).map((cat) => cat.name) ?? []),
    ...(categories.data?.tags ?? []),
  ].slice(0, 12);
  const places = locations.locations.filter((l) => l.kind === "box" || l.kind === "room").slice(0, 6);

  const header = (
    <View className="gap-inset px-margin pb-inset">
      <Display size={34}>Search</Display>
      <View className="min-h-[52px] flex-row items-center gap-stack rounded-control border-hairline border-border bg-input pl-inset">
        <SearchIcon size={18} color={c.mutedForeground} strokeWidth={1.8} />
        <TextInput
          accessibilityLabel="Search your stash"
          value={text}
          onChangeText={setText}
          placeholder="Name, tag, category or place"
          placeholderTextColor={c.mutedForeground}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => setTerm(text.trim())}
          className="min-h-[52px] flex-1 text-[17px] text-foreground"
        />
        {text.length > 0 ? <IconBtn icon={X} label="Clear search" color={c.mutedForeground} onPress={() => setText("")} /> : null}
      </View>
      {searching && results.data ? (
        <Text className="text-[13px] text-muted-foreground">
          {items.length === 0 ? "No matches" : `${plural(items.length, "match", "matches")} for “${term}”`}
        </Text>
      ) : null}
    </View>
  );

  const idle = (
    <View className="gap-group">
      {recent.length > 0 ? (
        <View>
          <View className="min-h-[44px] flex-row items-center justify-between px-margin">
            <Text className="text-[15px] font-semibold text-foreground">Recent searches</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setRecent([]);
                void clearRecentSearches();
              }}
              className="min-h-[44px] justify-center pl-inset active:opacity-70"
            >
              <Text className="text-[15px] text-link">Clear</Text>
            </Pressable>
          </View>
          {recent.map((entry) => (
            <Pressable
              key={entry}
              accessibilityRole="button"
              accessibilityLabel={`Search for ${entry}`}
              onPress={() => setText(entry)}
              className="min-h-[48px] flex-row items-center gap-item px-margin active:bg-secondary"
            >
              <Clock size={16} color={c.mutedForeground} strokeWidth={1.7} />
              <Text className="flex-1 text-[17px] text-foreground">{entry}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {suggestions.length > 0 ? (
        <View className="gap-item px-margin">
          <Text className="text-[15px] font-semibold text-foreground">Try a category or tag</Text>
          <View className="flex-row flex-wrap gap-stack">
            {suggestions.map((s) => (
              <Chip key={s} label={s} onPress={() => setText(s)} />
            ))}
          </View>
        </View>
      ) : null}
      {places.length > 0 ? (
        <View className="gap-item px-margin">
          <Text className="text-[15px] font-semibold text-foreground">Or a place</Text>
          <View className="flex-row flex-wrap gap-stack">
            {places.map((p) => (
              <Chip key={p.id} label={p.name} onPress={() => setText(p.name)} />
            ))}
          </View>
        </View>
      ) : null}
      {recent.length === 0 && suggestions.length === 0 && places.length === 0 ? (
        <Empty
          icon={SearchIcon}
          title="Find anything you own"
          body="Search by an item's name, its description, a tag, a category or the place it's kept. Add your first item to get started."
          action={{ label: "Add item", onPress: () => router.push("/item/form"), icon: Plus }}
        />
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        data={searching ? items : []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ ...readable, paddingTop: insets.top + space.inset, paddingBottom: space.pause, flexGrow: 1 }}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <ItemRow item={item} path={locations.pathFor(item.locationId)} last={index === items.length - 1} />
        )}
        ListEmptyComponent={
          !searching ? (
            idle
          ) : results.failed ? (
            <ErrorState what="search results" onRetry={results.refetch} />
          ) : results.loading ? (
            <RowsSkeleton rows={4} />
          ) : (
            <Empty
              icon={SearchX}
              title={`Nothing matches “${term}”`}
              body="Check the spelling, or try the room, box or tag instead of the item's name."
              action={{ label: "Add it as a new item", onPress: () => router.push({ pathname: "/item/form", params: { name: term } }), icon: Plus }}
            />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
