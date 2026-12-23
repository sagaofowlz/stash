import { router } from "expo-router";
import { ChevronRight, Download, LogOut, type LucideIcon, Settings, ShieldCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Avatar, Dialog, Display, ErrorState, Skeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { exportData, getProfile, updateProfile } from "@/lib/api.gen";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { readable } from "@/lib/layout";
import { failureMessage, useQuery } from "@/lib/query";
import { saveTextFile } from "@/lib/save-file";
import { signOutEverywhere, useAuth } from "@/lib/session";
import { formatDate, initials } from "@/lib/stash";
import { fonts, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

function Stat({ value, label }: { value: number | undefined; label: string }) {
  return (
    <View className="w-1/3 py-stack" accessibilityLabel={`${value ?? 0} ${label}`}>
      {value === undefined ? (
        <Skeleton className="mb-inline h-[30px] w-[44px]" />
      ) : (
        <RNText
          className="text-foreground"
          style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34, fontVariant: ["tabular-nums"] }}
        >
          {value}
        </RNText>
      )}
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
    </View>
  );
}

function SettingRow({
  icon: Icon,
  label,
  detail,
  onPress,
  danger,
  last,
  busy,
}: {
  icon: LucideIcon;
  label: string;
  detail?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
  busy?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      className="flex-row items-center gap-item px-inset active:bg-secondary"
    >
      <Icon size={20} color={danger ? c.destructive : c.accent} strokeWidth={1.7} />
      <View className={cn("min-h-[56px] flex-1 flex-row items-center gap-stack", !last && "border-b-hairline border-border")}>
        <View className="flex-1 py-stack">
          <Text className={cn("text-[17px]", danger ? "text-destructive" : "text-foreground")}>{label}</Text>
          {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
        </View>
        {danger ? null : <ChevronRight size={18} color={c.mutedForeground} strokeWidth={1.6} />}
      </View>
    </Pressable>
  );
}

export default function Profile() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session } = useAuth();
  const profile = useQuery("profile", getProfile);
  const appearance = useAppearance();
  const [exporting, setExporting] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const stats = profile.data?.stats;
  const name = profile.data?.displayName ?? "";

  // The theme chosen on another phone follows the account to this one.
  const savedTheme = profile.data?.theme;
  useEffect(() => {
    if (savedTheme === "dark" || savedTheme === "light") setAppearance(savedTheme);
  }, [savedTheme]);

  const chooseAppearance = (next: Appearance) => {
    setAppearance(next);
    updateProfile({ theme: next }).catch(() => toast.show({ message: "Theme changed on this phone only" }));
  };

  const runExport = async () => {
    setExporting(true);
    try {
      const data = await exportData();
      const stamp = data.exportedAt.slice(0, 10);
      await saveTextFile(`stash-export-${stamp}.json`, JSON.stringify(data, null, 2), "application/json");
      toast.show({ message: `Exported ${data.items.length} items and ${data.locations.length} locations` });
    } catch (error) {
      toast.show({ message: failureMessage(error, error instanceof Error && error.message.includes("latest") ? error.message : "Couldn't export your data") });
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      refreshControl={<RefreshControl refreshing={profile.refreshing} onRefresh={profile.refresh} />}
      contentContainerStyle={{ ...readable, paddingTop: insets.top + space.inset, paddingBottom: space.pause }}
    >
      <View className="px-margin">
        <Display size={34}>Profile</Display>
      </View>

      <View className="mt-inset flex-row items-center gap-inset px-margin">
        <Avatar text={initials(name, session?.user.email)} size={68} />
        <View className="flex-1 gap-inline">
          {profile.data ? <Display size={22}>{name || "Add your name"}</Display> : <Skeleton className="h-[24px] w-1/2" />}
          <Text className="text-[15px] text-muted-foreground">{session?.user.email ?? ""}</Text>
          {profile.data ? (
            <Text className="text-[13px] text-muted-foreground">{`Keeping track since ${formatDate(profile.data.memberSince)}`}</Text>
          ) : null}
        </View>
      </View>

      {profile.failed ? (
        <ErrorState what="your profile" onRetry={profile.refetch} />
      ) : (
        <View className="mt-group flex-row flex-wrap px-margin">
          <Stat value={stats?.items} label="Items" />
          <Stat value={stats?.locations} label="Locations" />
          <Stat value={stats?.boxes} label="Boxes" />
          <Stat value={stats?.photos} label="Photos" />
          <Stat value={stats?.favorites} label="Favorites" />
          <Stat value={stats?.categories} label="Categories" />
        </View>
      )}

      <View className="mt-group gap-item px-margin">
        <Text className="text-[15px] font-semibold text-foreground">Theme</Text>
        <SegmentedControl<Appearance>
          value={appearance}
          onChange={chooseAppearance}
          options={[
            { label: "Dark", value: "dark" },
            { label: "Light", value: "light" },
          ]}
        />
      </View>

      <View className="mx-margin mt-group overflow-hidden rounded-card border-hairline border-border bg-card">
        <SettingRow icon={Settings} label="Account settings" detail="Name, password, delete account" onPress={() => router.push("/account")} />
        <SettingRow
          icon={Download}
          label={exporting ? "Preparing your export…" : "Export my data"}
          detail="Every item and location as a file"
          onPress={runExport}
          busy={exporting}
        />
        <SettingRow icon={ShieldCheck} label="Privacy" onPress={() => router.push("/privacy")} last />
      </View>

      <View className="mx-margin mt-inset overflow-hidden rounded-card border-hairline border-border bg-card">
        <SettingRow icon={LogOut} label="Sign out" onPress={() => setConfirmSignOut(true)} danger last />
      </View>

      <Dialog
        visible={confirmSignOut}
        title="Sign out of Stash?"
        message="Your inventory stays safe in your account and is here when you sign back in."
        onClose={() => setConfirmSignOut(false)}
        actions={[
          {
            label: "Sign out",
            tone: "danger",
            busy: signingOut,
            onPress: () => {
              setSigningOut(true);
              void signOutEverywhere().finally(() => {
                setSigningOut(false);
                setConfirmSignOut(false);
              });
            },
          },
          { label: "Stay signed in", onPress: () => setConfirmSignOut(false) },
        ]}
      />
    </ScrollView>
  );
}
