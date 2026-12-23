import { router, Stack, useLocalSearchParams } from "expo-router";
import { ChevronRight, MapPin } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocations } from "@/components/stash/data";
import { kindIcon } from "@/components/stash/rows";
import { Btn, Chip, Field, Notice, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createLocation, updateLocation } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { awaitLocationChoice } from "@/lib/picker";
import { failureMessage, invalidate } from "@/lib/query";
import { KIND_LABEL, KIND_ORDER, type LocationKind } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

// A new place inside another is most often the next level down.
const NEXT_KIND: Record<string, LocationKind> = {
  home: "room",
  room: "closet",
  cabinet: "shelf",
  closet: "shelf",
  shelf: "box",
  drawer: "box",
  box: "box",
};

export default function LocationForm() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string; parentId?: string }>();
  const { index, pathFor, loading } = useLocations();
  const existing = params.id ? index.byId.get(params.id) : undefined;
  const editing = Boolean(params.id);
  const startParent = params.parentId || null;
  const parentKind = startParent ? index.byId.get(startParent)?.kind : undefined;

  const [ready, setReady] = useState(!editing);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<LocationKind>(parentKind ? (NEXT_KIND[parentKind] ?? "box") : "home");
  const [kindChosen, setKindChosen] = useState(false);
  const [parentId, setParentId] = useState<string | null>(startParent);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ name?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!existing || ready) return;
    setName(existing.name);
    setKind((KIND_ORDER as string[]).includes(existing.kind) ? (existing.kind as LocationKind) : "box");
    setKindChosen(true);
    setParentId(existing.parentId);
    setNote(existing.note);
    setReady(true);
  }, [existing, ready]);

  // Until the person picks a kind themselves, it follows where the new place goes.
  useEffect(() => {
    if (editing || kindChosen) return;
    const k = parentId ? index.byId.get(parentId)?.kind : undefined;
    setKind(k ? (NEXT_KIND[k] ?? "box") : "home");
  }, [parentId, index, editing, kindChosen]);

  const save = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setErrors({ name: "Give the location a name." });
      return;
    }
    if (cleanName.length > 60) {
      setErrors({ name: "Keep the name under 60 characters." });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      if (params.id) {
        await updateLocation({ id: params.id, name: cleanName, kind, note: note.trim(), parentId });
        invalidate("locations", "home", "search", "profile");
        toast.show({ message: "Changes saved" });
        router.back();
      } else {
        const created = await createLocation({ name: cleanName, kind, note: note.trim(), parentId });
        invalidate("locations", "home", "profile");
        success();
        toast.show({ message: `${created.name} created` });
        router.replace({ pathname: "/location/[id]", params: { id: created.id } });
      }
    } catch (error) {
      setErrors({ form: failureMessage(error, "Couldn't save the location. Check your connection and try again.") });
    } finally {
      setSaving(false);
    }
  };

  if (!ready) {
    return (
      <View className="flex-1 bg-background pt-inset">
        {loading ? <RowsSkeleton /> : <Notice>This location no longer exists.</Notice>}
      </View>
    );
  }

  const parentPath = pathFor(parentId);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ title: editing ? "Edit location" : "New location" }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: space.group, gap: space.margin }}
      >
        {errors.form ? <Notice>{errors.form}</Notice> : null}
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          placeholder="Such as Bedroom or Box 04"
          maxLength={60}
          autoFocus={!editing}
          returnKeyType="done"
        />
        <View className="gap-stack">
          <Text className="text-[13px] font-medium text-muted-foreground">Kind</Text>
          <View className="flex-row flex-wrap gap-stack">
            {KIND_ORDER.map((k) => (
              <Chip
                key={k}
                label={KIND_LABEL[k]}
                icon={kindIcon(k)}
                selected={k === kind}
                onPress={() => {
                  setKind(k);
                  setKindChosen(true);
                }}
              />
            ))}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={parentPath ? `Inside ${parentPath}. Change` : "At the top level. Choose where it sits"}
          onPress={() => {
            awaitLocationChoice(setParentId);
            router.push({ pathname: "/pick-location", params: { current: parentId ?? "", movingId: params.id ?? "new" } });
          }}
          className="gap-stack active:opacity-80"
        >
          <Text className="text-[13px] font-medium text-muted-foreground">Inside</Text>
          <View className="min-h-[52px] flex-row items-center gap-stack rounded-control border-hairline border-border bg-input px-inset py-item">
            <MapPin size={18} color={parentPath ? c.link : c.mutedForeground} strokeWidth={1.7} />
            <Text className={cn("flex-1 text-[17px] leading-[22px]", parentPath ? "text-foreground" : "text-muted-foreground")}>
              {parentPath || "Top level"}
            </Text>
            <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />
          </View>
        </Pressable>
        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Such as top shelf, behind the suitcases"
          multiline
          textAlignVertical="top"
          maxLength={500}
          className="min-h-[88px]"
        />
      </ScrollView>
      <View className="border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: Math.max(insets.bottom, space.item) }}>
        <Btn label={editing ? "Save changes" : "Create location"} onPress={save} busy={saving} />
      </View>
    </KeyboardAvoidingView>
  );
}
