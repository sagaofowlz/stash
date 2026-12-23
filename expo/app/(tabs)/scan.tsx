import { router, useIsFocused } from "expo-router";
import { CameraOff, Flashlight, FlashlightOff, ScanLine } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Display, Field, IconBtn, Notice } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { ApiError, resolveQr } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { hasNative, UPDATE_NEEDED } from "@/lib/native";
import { parseLabel } from "@/lib/stash";
import { space, useThemeColors } from "@/lib/theme";

const camera = hasNative("ExpoCamera") ? (require("expo-camera") as typeof import("expo-camera")) : null;

type Status = { tone: "info" | "error"; text: string } | null;

/** Looks a label up and opens its location. Returns what to tell the person when it can't. */
async function openLabel(raw: string): Promise<string | null> {
  const code = parseLabel(raw);
  if (!code) return "That isn't a Stash label. Scan the QR code printed from one of your locations.";
  try {
    const { locationId } = await resolveQr({ code });
    success();
    router.push({ pathname: "/location/[id]", params: { id: locationId } });
    return null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return "This label isn't in your stash. It may have been regenerated, or it belongs to another account.";
    }
    return "Couldn't look that label up. Check your connection and try again.";
  }
}

function Viewfinder({ cam, onStatus }: { cam: typeof import("expo-camera"); onStatus: (status: Status) => void }) {
  const c = useThemeColors();
  const focused = useIsFocused();
  const [torch, setTorch] = useState(false);
  const busy = useRef(false);
  const [permission, requestPermission] = cam.useCameraPermissions();

  const onScanned = useCallback(
    ({ data }: { data: string }) => {
      if (busy.current) return;
      busy.current = true;
      onStatus({ tone: "info", text: "Opening…" });
      void openLabel(data).then((problem) => {
        onStatus(problem ? { tone: "error", text: problem } : null);
        // A label held in view is read many times a second; wait before reading it again.
        setTimeout(() => {
          busy.current = false;
        }, 2500);
      });
    },
    [onStatus],
  );

  if (!permission) return <View className="aspect-square w-full rounded-hero bg-card" />;

  if (!permission.granted) {
    return (
      <View className="aspect-square w-full items-center justify-center gap-item rounded-hero border-hairline border-border bg-card p-margin">
        <ScanLine size={32} color={c.accent} strokeWidth={1.5} />
        <Text className="text-center text-[17px] leading-[23px] text-foreground">
          {permission.canAskAgain
            ? "Stash uses the camera to read the label on a box and open its contents."
            : "Camera access is off for Stash. Turn it on in Settings to scan labels."}
        </Text>
        {permission.canAskAgain ? (
          <Btn label="Continue" compact onPress={() => void requestPermission()} />
        ) : Platform.OS !== "web" ? (
          <Btn label="Open Settings" tone="quiet" compact onPress={() => void Linking.openSettings()} />
        ) : null}
      </View>
    );
  }

  return (
    <View className="aspect-square w-full overflow-hidden rounded-hero bg-card">
      {focused ? (
        <cam.CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={onScanned}
        />
      ) : null}
      {/* The frame the label goes in. */}
      <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 top-0 items-center justify-center">
        <View className="h-[62%] w-[62%] rounded-card border-2 border-primary-foreground/80" />
      </View>
      {Platform.OS !== "web" ? (
        <View className="absolute bottom-item right-item">
          <IconBtn
            icon={torch ? FlashlightOff : Flashlight}
            label={torch ? "Turn the light off" : "Turn the light on"}
            filled
            onPress={() => setTorch((on) => !on)}
          />
        </View>
      ) : null}
    </View>
  );
}

export default function Scan() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const openTyped = async () => {
    if (!parseLabel(code)) {
      setCodeError("Enter the 8 characters printed under the QR code, such as A3F9-2C1B.");
      return;
    }
    setCodeError(undefined);
    setBusy(true);
    const problem = await openLabel(code);
    setBusy(false);
    if (problem) setCodeError(problem);
    else setCode("");
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          paddingTop: insets.top + space.inset,
          paddingBottom: space.pause,
          paddingHorizontal: space.margin,
          gap: space.inset,
        }}
      >
        <View>
          <Display size={34}>Scan</Display>
          <Text className="mt-inline text-[15px] leading-[22px] text-muted-foreground">
            Point the camera at a box's label to see what's inside.
          </Text>
        </View>

        {camera ? (
          <Viewfinder cam={camera} onStatus={setStatus} />
        ) : (
          <View className="aspect-square w-full items-center justify-center gap-item rounded-hero border-hairline border-border bg-card p-margin">
            <CameraOff size={32} color={c.mutedForeground} strokeWidth={1.5} />
            <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">{UPDATE_NEEDED}</Text>
          </View>
        )}

        {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}

        <View className="mt-stack gap-item">
          <Field
            label="Or type the code under the QR code"
            value={code}
            onChangeText={setCode}
            error={codeError}
            placeholder="A3F9-2C1B"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={40}
            returnKeyType="go"
            onSubmitEditing={openTyped}
            style={{ fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }), letterSpacing: 2 }}
          />
          <Btn label="Open location" tone="quiet" onPress={openTyped} busy={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
