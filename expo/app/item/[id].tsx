import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Camera, ChevronRight, Images, MapPin, PackageSearch, Trash2, X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { useLocations } from "@/components/stash/data";
import { Btn, Chip, Dialog, Display, Empty, ErrorState, IconBtn, Notice, Skeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  addItemPhoto,
  ApiError,
  deleteItem,
  deleteItemPhoto,
  duplicateItem,
  getItem,
  type GetItemOutput,
  updateItem,
} from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH, readable } from "@/lib/layout";
import { PhotoError, pickPhotos } from "@/lib/photos";
import { awaitLocationChoice } from "@/lib/picker";
import { failureMessage, invalidate, setQueryData, useQuery } from "@/lib/query";
import { formatDate } from "@/lib/stash";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 12;
const CHANGED = ["home", "items", "search", "profile", "locations", "categories"];

export default function ItemDetail() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const key = `item:${id}`;
  const query = useQuery(key, () => getItem({ id }));
  const { pathFor } = useLocations();
  const window = useWindowDimensions();
  const width = Math.min(window.width, READABLE_WIDTH);
  const [page, setPage] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [working, setWorking] = useState(false);
  const item = query.data;

  const apply = (next: GetItemOutput) => {
    setQueryData(key, next);
    invalidate(...CHANGED);
  };

  const notFound = query.failed;

  const addPhotos = async (source: "camera" | "library", replacePhotoId?: string) => {
    if (!item) return;
    setPhotoError(undefined);
    const room = replacePhotoId ? 1 : MAX_PHOTOS - item.photos.length;
    if (room <= 0) {
      setPhotoError(`An item can hold up to ${MAX_PHOTOS} photos. Remove one to add another.`);
      return;
    }
    try {
      const photos = await pickPhotos(source, room);
      if (photos.length === 0) return;
      let latest: GetItemOutput | null = null;
      for (const [i, photo] of photos.entries()) {
        setUploading(photos.length > 1 ? `Saving photo ${i + 1} of ${photos.length}…` : "Saving photo…");
        latest = await addItemPhoto({
          id: item.id,
          base64: photo.base64,
          width: photo.width,
          height: photo.height,
          ...(replacePhotoId ? { replacePhotoId } : {}),
        });
      }
      if (latest) apply(latest);
      toast.show({ message: replacePhotoId ? "Photo replaced" : photos.length > 1 ? `${photos.length} photos added` : "Photo added" });
    } catch (error) {
      setPhotoError(error instanceof PhotoError ? error.message : failureMessage(error, "Couldn't save the photo. Check your connection and try again."));
      query.refetch();
    } finally {
      setUploading(null);
    }
  };

  const removePhoto = async (photoId: string) => {
    setViewer(null);
    setUploading("Removing photo…");
    try {
      apply(await deleteItemPhoto({ id: photoId }));
      setPage(0);
      toast.show({ message: "Photo removed" });
    } catch (error) {
      setPhotoError(failureMessage(error, "Couldn't remove the photo. Try again."));
    } finally {
      setUploading(null);
    }
  };

  const toggleFavorite = async () => {
    if (!item) return;
    tick();
    const favorite = !item.favorite;
    setQueryData(key, { ...item, favorite });
    try {
      apply(await updateItem({ id: item.id, favorite }));
    } catch {
      setQueryData(key, item);
      toast.show({ message: "Couldn't update favorites" });
    }
  };

  const move = () => {
    if (!item) return;
    awaitLocationChoice((locationId) => {
      if (locationId === item.locationId) return;
      updateItem({ id: item.id, locationId })
        .then((next) => {
          apply(next);
          toast.show({ message: locationId ? `Moved to ${pathFor(locationId)}` : "Taken out of its location" });
        })
        .catch((error: unknown) => toast.show({ message: failureMessage(error, "Couldn't move the item") }));
    });
    router.push({ pathname: "/pick-location", params: { current: item.locationId ?? "" } });
  };

  const duplicate = async () => {
    if (!item || working) return;
    setWorking(true);
    try {
      const copy = await duplicateItem({ id: item.id });
      setQueryData(`item:${copy.id}`, copy);
      invalidate(...CHANGED);
      toast.show({ message: "Copy created" });
      router.push({ pathname: "/item/[id]", params: { id: copy.id } });
    } catch (error) {
      toast.show({ message: failureMessage(error, "Couldn't duplicate the item") });
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteItem({ id: item.id });
      invalidate(...CHANGED);
      toast.show({ message: `${item.name} deleted` });
      setConfirmDelete(false);
      router.back();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) router.back();
      else toast.show({ message: failureMessage(error, "Couldn't delete the item") });
    } finally {
      setDeleting(false);
    }
  };

  if (notFound) {
    return (
      <View className="flex-1 bg-background">
        <ErrorState what="this item" onRetry={query.refetch} />
      </View>
    );
  }

  if (!item) {
    return (
      <View className="flex-1 gap-inset bg-background">
        <Skeleton className="w-full rounded-none" />
        <View style={{ height: width * 0.8 }} className="bg-muted" />
        <View className="gap-item px-margin">
          <Skeleton className="h-[30px] w-2/3" />
          <Skeleton className="h-[16px] w-1/2" />
        </View>
      </View>
    );
  }

  const path = pathFor(item.locationId);
  const shown = viewer !== null ? item.photos[viewer] : undefined;

  return (
    <>
      <Stack.Screen options={{ title: "" }} />
      <HeaderActions
        actions={[
          {
            icon: item.favorite ? "heart.fill" : "heart",
            android: "favorite",
            label: item.favorite ? "Remove from favorites" : "Add to favorites",
            onPress: toggleFavorite,
          },
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [
              { label: "Edit details", icon: "pencil", onPress: () => router.push({ pathname: "/item/form", params: { id: item.id } }) },
              { label: "Move", icon: "folder", onPress: move },
              { label: "Duplicate", icon: "doc.on.doc", onPress: () => void duplicate() },
              { label: "Delete", icon: "trash", destructive: true, onPress: () => setConfirmDelete(true) },
            ],
          },
        ]}
      />
      <ScrollView className="flex-1 bg-background" contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + space.pause }}>
        {item.photos.length > 0 ? (
          <View>
            <FlatList
              horizontal
              pagingEnabled
              data={item.photos}
              keyExtractor={(photo) => photo.id}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item: photo, index }) => (
                <Pressable
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Photo ${index + 1} of ${item.photos.length}. Open full size`}
                  onPress={() => setViewer(index)}
                >
                  <Image
                    source={{ uri: photo.url, cacheKey: photo.key }}
                    style={{ width, height: width * 0.8 }}
                    contentFit="cover"
                    transition={200}
                    {...(index === 0 ? { priority: "high" as const } : {})}
                  />
                </Pressable>
              )}
            />
            {item.photos.length > 1 ? (
              <View className="absolute bottom-item left-0 right-0 flex-row justify-center gap-inline" pointerEvents="none">
                {item.photos.map((photo, i) => (
                  <View
                    key={photo.id}
                    className={cn("h-[6px] rounded-full", i === page ? "w-[18px] bg-primary-foreground" : "w-[6px] bg-primary-foreground/50")}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <View
            className="mx-margin mt-stack items-center justify-center gap-stack rounded-hero bg-card"
            style={{ height: 180, borderWidth: hairline, borderColor: c.border }}
          >
            <PackageSearch size={30} color={c.mutedForeground} strokeWidth={1.4} />
            <Text className="text-[15px] text-muted-foreground">No photos yet</Text>
          </View>
        )}

        <View className="mt-inset flex-row gap-stack px-margin">
          <Btn label="Take photo" tone="quiet" compact icon={Camera} className="flex-1" disabled={uploading !== null} onPress={() => void addPhotos("camera")} />
          <Btn label="Choose photos" tone="quiet" compact icon={Images} className="flex-1" disabled={uploading !== null} onPress={() => void addPhotos("library")} />
        </View>
        {uploading ? <Text className="mt-stack px-margin text-[13px] text-muted-foreground">{uploading}</Text> : null}
        {photoError ? (
          <View className="mt-stack px-margin">
            <Notice>{photoError}</Notice>
          </View>
        ) : null}

        <View className="mt-group gap-stack px-margin">
          <Display size={28}>{item.name}</Display>
          {item.categoryName ? <Text className="text-[15px] text-muted-foreground">{item.categoryName}</Text> : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={path ? `Kept in ${path}. Open this location` : "Not placed yet. Choose a location"}
          onPress={() => (item.locationId ? router.push({ pathname: "/location/[id]", params: { id: item.locationId } }) : move())}
          className="mx-margin mt-inset min-h-[64px] flex-row items-center gap-item rounded-card border-hairline border-border bg-card px-inset py-item active:opacity-80"
        >
          <MapPin size={20} color={c.accent} strokeWidth={1.7} />
          <View className="flex-1 gap-inline">
            <Text className="text-[13px] text-muted-foreground">{path ? "Kept in" : "Not placed yet"}</Text>
            <Text className="text-[17px] font-medium leading-[23px] text-foreground">{path || "Choose where it lives"}</Text>
          </View>
          <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
        </Pressable>

        <View className="mx-margin mt-group flex-row">
          <View className="flex-1 gap-inline">
            <Text className="text-[13px] text-muted-foreground">Quantity</Text>
            <Text className="text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {item.quantity}
            </Text>
          </View>
          <View className="flex-1 gap-inline">
            <Text className="text-[13px] text-muted-foreground">Added</Text>
            <Text className="text-[17px] text-foreground">{formatDate(item.createdAt)}</Text>
          </View>
        </View>

        {item.description ? (
          <View className="mx-margin mt-group gap-stack">
            <Text className="text-[13px] text-muted-foreground">Description</Text>
            <Text className="text-[17px] leading-[25px] text-foreground">{item.description}</Text>
          </View>
        ) : null}

        {item.tags.length > 0 ? (
          <View className="mx-margin mt-group gap-stack">
            <Text className="text-[13px] text-muted-foreground">Tags</Text>
            <View className="flex-row flex-wrap gap-stack">
              {item.tags.map((tag) => (
                <Chip key={tag} label={tag} />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={shown !== undefined} animationType="fade" onRequestClose={() => setViewer(null)} statusBarTranslucent>
        <View className="flex-1" style={{ backgroundColor: "#0b0a0b", paddingTop: insets.top, paddingBottom: insets.bottom + space.inset }}>
          <View className="flex-row justify-end px-stack">
            <IconBtn icon={X} label="Close photo" color="#f0e9e6" onPress={() => setViewer(null)} />
          </View>
          {shown ? (
            <Image
              source={{ uri: shown.url, cacheKey: shown.key }}
              style={{ flex: 1 }}
              contentFit="contain"
              accessibilityLabel={`Photo of ${item.name}`}
            />
          ) : null}
          <View className="flex-row gap-stack px-margin pt-inset">
            <Btn
              label="Replace"
              tone="quiet"
              compact
              icon={Camera}
              className="flex-1"
              onPress={() => {
                const photoId = shown?.id;
                setViewer(null);
                if (photoId) void addPhotos("library", photoId);
              }}
            />
            <Btn
              label="Remove"
              tone="danger"
              compact
              icon={Trash2}
              className="flex-1"
              onPress={() => (shown ? void removePhoto(shown.id) : undefined)}
            />
          </View>
        </View>
      </Modal>

      <Dialog
        visible={confirmDelete}
        title={`Delete ${item.name}?`}
        message={item.photos.length > 0 ? "The item and its photos will be erased. This can't be undone." : "This can't be undone."}
        onClose={() => setConfirmDelete(false)}
        actions={[
          { label: "Delete item", tone: "danger", onPress: remove, busy: deleting },
          { label: "Cancel", onPress: () => setConfirmDelete(false) },
        ]}
      />
    </>
  );
}
