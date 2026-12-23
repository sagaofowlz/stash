import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Camera, ChevronRight, Heart, Images, MapPin, Minus, Plus, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCategories, useLocations } from "@/components/stash/data";
import { Btn, Chip, ErrorState, Field, IconBtn, Notice, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { addItemPhoto, createCategory, createItem, getItem, updateItem } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { PhotoError, pickPhotos, type PreparedPhoto } from "@/lib/photos";
import { awaitLocationChoice } from "@/lib/picker";
import { failureMessage, invalidate, setQueryData, useQuery } from "@/lib/query";
import { parseQuantity, parseTags } from "@/lib/stash";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 12;

export default function ItemForm() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string; locationId?: string; name?: string }>();
  const editing = Boolean(params.id);
  const existing = useQuery(params.id ? `item:${params.id}` : null, () => getItem({ id: params.id ?? "" }));
  const categories = useCategories();
  const { pathFor } = useLocations();

  const [ready, setReady] = useState(!editing);
  const [name, setName] = useState(params.name ?? "");
  const [quantity, setQuantity] = useState("1");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(params.locationId || null);
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; description?: string; category?: string; form?: string }>({});
  const [saving, setSaving] = useState<string | null>(null);

  const loaded = existing.data;
  useEffect(() => {
    if (!loaded || ready) return;
    setName(loaded.name);
    setQuantity(String(loaded.quantity));
    setCategoryId(loaded.categoryId);
    setLocationId(loaded.locationId);
    setTags(loaded.tags.join(", "));
    setDescription(loaded.description);
    setFavorite(loaded.favorite);
    setReady(true);
  }, [loaded, ready]);

  const stepQuantity = (by: number) => setQuantity(String(Math.min(9999, Math.max(1, parseQuantity(quantity) + by))));

  const stage = async (source: "camera" | "library") => {
    setErrors((e) => ({ ...e, form: undefined }));
    try {
      const picked = await pickPhotos(source, MAX_PHOTOS - photos.length);
      setPhotos((current) => [...current, ...picked].slice(0, MAX_PHOTOS));
    } catch (error) {
      setErrors((e) => ({ ...e, form: error instanceof PhotoError ? error.message : "Couldn't open that photo. Try another one." }));
    }
  };

  const addCategory = async () => {
    const label = (newCategory ?? "").trim();
    if (!label) {
      setErrors((e) => ({ ...e, category: "Give the category a name." }));
      return;
    }
    try {
      const created = await createCategory({ name: label });
      invalidate("categories");
      setCategoryId(created.id);
      setNewCategory(null);
      setErrors((e) => ({ ...e, category: undefined }));
    } catch (error) {
      setErrors((e) => ({ ...e, category: failureMessage(error, "Couldn't add the category.") }));
    }
  };

  const save = async () => {
    const next: typeof errors = {};
    const cleanName = name.trim();
    if (!cleanName) next.name = "Give the item a name.";
    else if (cleanName.length > 80) next.name = "Keep the name under 80 characters.";
    if (description.trim().length > 1000) next.description = "Keep the description under 1000 characters.";
    setErrors(next);
    if (next.name || next.description) return;

    const fields = {
      name: cleanName,
      description: description.trim(),
      quantity: parseQuantity(quantity),
      categoryId,
      locationId,
      tags: parseTags(tags),
      favorite,
    };
    setSaving(editing ? "Saving…" : "Adding…");
    try {
      if (params.id) {
        const updated = await updateItem({ id: params.id, ...fields });
        setQueryData(`item:${updated.id}`, updated);
        invalidate("home", "items", "search", "profile", "locations", "categories");
        toast.show({ message: "Changes saved" });
        router.back();
        return;
      }
      let created = await createItem(fields);
      let failedPhotos = 0;
      for (const [i, photo] of photos.entries()) {
        setSaving(`Saving photo ${i + 1} of ${photos.length}…`);
        try {
          created = await addItemPhoto({ id: created.id, base64: photo.base64, width: photo.width, height: photo.height });
        } catch {
          failedPhotos += 1;
        }
      }
      setQueryData(`item:${created.id}`, created);
      invalidate("home", "items", "search", "profile", "locations", "categories");
      success();
      toast.show({
        message: failedPhotos > 0 ? `${created.name} added, but ${failedPhotos} photo${failedPhotos === 1 ? "" : "s"} didn't upload` : `${created.name} added`,
      });
      router.replace({ pathname: "/item/[id]", params: { id: created.id } });
    } catch (error) {
      setErrors({ form: failureMessage(error, "Couldn't save the item. Check your connection and try again.") });
    } finally {
      setSaving(null);
    }
  };

  if (editing && existing.failed) {
    return (
      <View className="flex-1 bg-background">
        <ErrorState what="this item" onRetry={existing.refetch} />
      </View>
    );
  }
  if (!ready) {
    return (
      <View className="flex-1 bg-background pt-inset">
        <RowsSkeleton />
      </View>
    );
  }

  const path = pathFor(locationId);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ title: editing ? "Edit item" : "New item" }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingTop: space.stack, paddingBottom: space.group, gap: space.margin }}
      >
        {!editing ? (
          <View className="gap-stack">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Take a photo"
                onPress={() => void stage("camera")}
                className="h-[104px] w-[104px] items-center justify-center gap-stack rounded-card bg-primary active:opacity-85"
              >
                <Camera size={24} color={c.primaryForeground} strokeWidth={1.7} />
                <Text className="text-[13px] font-semibold text-primary-foreground">Take photo</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose photos from your library"
                onPress={() => void stage("library")}
                className="h-[104px] w-[104px] items-center justify-center gap-stack rounded-card border-hairline border-border bg-card active:opacity-80"
              >
                <Images size={24} color={c.accent} strokeWidth={1.7} />
                <Text className="text-[13px] font-semibold text-foreground">Choose</Text>
              </Pressable>
              {photos.map((photo, i) => (
                <View key={photo.uri} className="h-[104px] w-[104px]">
                  <Image
                    source={{ uri: photo.uri }}
                    style={{ width: 104, height: 104, borderRadius: 18, borderWidth: hairline, borderColor: c.border }}
                    contentFit="cover"
                    accessibilityLabel={`Photo ${i + 1}`}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo ${i + 1}`}
                    onPress={() => setPhotos((current) => current.filter((p) => p.uri !== photo.uri))}
                    className="absolute right-0 top-0 h-[44px] w-[44px] items-end p-inline active:opacity-70"
                  >
                    <View className="h-[26px] w-[26px] items-center justify-center rounded-full" style={{ backgroundColor: "rgba(17,17,18,0.78)" }}>
                      <X size={15} color="#f0e9e6" strokeWidth={2} />
                    </View>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View className="gap-margin px-margin">
          {errors.form ? <Notice>{errors.form}</Notice> : null}

          <Field label="Name" value={name} onChangeText={setName} error={errors.name} placeholder="Such as Nintendo controller" maxLength={80} returnKeyType="done" />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={path ? `Location: ${path}. Change` : "Choose a location"}
            onPress={() => {
              awaitLocationChoice(setLocationId);
              router.push({ pathname: "/pick-location", params: { current: locationId ?? "" } });
            }}
            className="gap-stack active:opacity-80"
          >
            <Text className="text-[13px] font-medium text-muted-foreground">Location</Text>
            <View className="min-h-[52px] flex-row items-center gap-stack rounded-control border-hairline border-border bg-input px-inset py-item">
              <MapPin size={18} color={path ? c.link : c.mutedForeground} strokeWidth={1.7} />
              <Text className={cn("flex-1 text-[17px] leading-[22px]", path ? "text-foreground" : "text-muted-foreground")}>
                {path || "Choose where it lives"}
              </Text>
              <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
            </View>
          </Pressable>

          <View className="gap-stack">
            <Text className="text-[13px] font-medium text-muted-foreground">Category</Text>
            <View className="flex-row flex-wrap gap-stack">
              {(categories.data?.categories ?? []).map((category) => (
                <Chip
                  key={category.id}
                  label={category.name}
                  selected={category.id === categoryId}
                  onPress={() => setCategoryId(category.id === categoryId ? null : category.id)}
                />
              ))}
              {newCategory === null ? <Chip label="New" icon={Plus} onPress={() => setNewCategory("")} /> : null}
            </View>
            {newCategory !== null ? (
              <View className="flex-row gap-stack">
                <TextInput
                  accessibilityLabel="New category name"
                  autoFocus
                  value={newCategory}
                  onChangeText={setNewCategory}
                  placeholder="Category name"
                  placeholderTextColor={c.mutedForeground}
                  maxLength={40}
                  returnKeyType="done"
                  onSubmitEditing={addCategory}
                  className="min-h-[48px] flex-1 rounded-control border-hairline border-border bg-input px-inset text-[17px] text-foreground"
                />
                <Btn label="Add" tone="quiet" compact onPress={addCategory} />
                <IconBtn icon={X} label="Cancel new category" color={c.mutedForeground} onPress={() => setNewCategory(null)} />
              </View>
            ) : null}
            {errors.category ? <Text className="text-[13px] text-destructive">{errors.category}</Text> : null}
          </View>

          <View className="gap-stack">
            <Text className="text-[13px] font-medium text-muted-foreground">Quantity</Text>
            <View className="flex-row items-center gap-stack">
              <IconBtn icon={Minus} label="One fewer" filled onPress={() => stepQuantity(-1)} />
              <TextInput
                accessibilityLabel="Quantity"
                value={quantity}
                onChangeText={(text) => setQuantity(text.replace(/[^\d]/g, "").slice(0, 4))}
                onBlur={() => setQuantity(String(parseQuantity(quantity)))}
                keyboardType="number-pad"
                selectTextOnFocus
                className="min-h-[48px] w-[84px] rounded-control border-hairline border-border bg-input text-center text-[17px] text-foreground"
                style={{ fontVariant: ["tabular-nums"] }}
              />
              <IconBtn icon={Plus} label="One more" filled onPress={() => stepQuantity(1)} />
            </View>
          </View>

          <Field
            label="Tags"
            value={tags}
            onChangeText={setTags}
            hint="Separate tags with commas."
            placeholder="cables, spare, winter"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            error={errors.description}
            placeholder="Anything that helps you recognise it"
            multiline
            textAlignVertical="top"
            maxLength={1000}
            className="min-h-[104px]"
          />

          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: favorite }}
            accessibilityLabel="Favorite"
            onPress={() => setFavorite((f) => !f)}
            className="min-h-[52px] flex-row items-center gap-item rounded-control border-hairline border-border bg-card px-inset active:opacity-80"
          >
            <Heart size={20} color={c.accent} fill={favorite ? c.accent : "transparent"} strokeWidth={1.7} />
            <Text className="flex-1 text-[17px] text-foreground">Keep in favorites</Text>
            <Text className="text-[15px] text-muted-foreground">{favorite ? "Yes" : "No"}</Text>
          </Pressable>
        </View>
      </ScrollView>
      <View
        className="border-t-hairline border-border bg-background px-margin pt-item"
        style={{ paddingBottom: Math.max(insets.bottom, space.item) }}
      >
        <Btn label={saving ?? (editing ? "Save changes" : "Add to stash")} onPress={save} busy={saving !== null} />
      </View>
    </KeyboardAvoidingView>
  );
}
