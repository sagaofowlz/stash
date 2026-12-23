import { useLocalSearchParams } from "expo-router";
import { Printer, RefreshCw, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Platform, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocations } from "@/components/stash/data";
import { QrCode } from "@/components/stash/QrCode";
import { Btn, Dialog, Notice, RowsSkeleton } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { regenerateLocationQr } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { hasNative, UPDATE_NEEDED } from "@/lib/native";
import { failureMessage, invalidate } from "@/lib/query";
import { labelHtml } from "@/lib/qr";
import { labelCode, labelPayload } from "@/lib/stash";
import { fonts, space } from "@/lib/theme";

export default function LocationLabel() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { index, pathFor, loading } = useLocations();
  const location = index.byId.get(id);
  const [busy, setBusy] = useState<"print" | "share" | null>(null);
  const [problem, setProblem] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  if (!location) {
    return <View className="flex-1 bg-background pt-inset">{loading ? <RowsSkeleton /> : <Notice>This location no longer exists.</Notice>}</View>;
  }

  const payload = labelPayload(location.qrToken);
  const code = labelCode(location.qrToken);
  const path = pathFor(location.id);
  const html = () => labelHtml({ payload, name: location.name, path, code });

  const print = async () => {
    setProblem(undefined);
    if (!hasNative("ExpoPrint")) {
      setProblem(UPDATE_NEEDED);
      return;
    }
    setBusy("print");
    try {
      const Print = require("expo-print") as typeof import("expo-print");
      await Print.printAsync({ html: html() });
    } catch {
      // Closing the print sheet without printing is not a failure.
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setProblem(undefined);
    if (!hasNative("ExpoPrint") || !hasNative("ExpoSharing")) {
      setProblem(UPDATE_NEEDED);
      return;
    }
    setBusy("share");
    try {
      const Print = require("expo-print") as typeof import("expo-print");
      const Sharing = require("expo-sharing") as typeof import("expo-sharing");
      const file = await Print.printToFileAsync({ html: html() });
      await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `${location.name} label` });
    } catch {
      setProblem("Couldn't prepare the label file. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      await regenerateLocationQr({ id: location.id });
      invalidate("locations");
      setConfirm(false);
      toast.show({ message: "New code ready to print" });
    } catch (error) {
      toast.show({ message: failureMessage(error, "Couldn't make a new code") });
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.inset }}
    >
      {/* The label as it prints: dark on white whatever the theme, so the code scans. */}
      <View className="items-center gap-stack rounded-hero p-margin" style={{ backgroundColor: "#ffffff" }}>
        <RNText style={{ color: "#702c3d", fontSize: 11, letterSpacing: 4, fontWeight: "600" }}>STASH</RNText>
        <QrCode value={payload} size={220} />
        <RNText style={{ color: "#111112", fontFamily: fonts.display, fontSize: 24, lineHeight: 30, textAlign: "center" }}>{location.name}</RNText>
        {path !== location.name ? <RNText style={{ color: "#55494c", fontSize: 13, textAlign: "center" }}>{path}</RNText> : null}
        <View style={{ height: 1, alignSelf: "stretch", backgroundColor: "#111112", opacity: 0.2, marginTop: 4 }} />
        <RNText
          accessibilityLabel={`Label code ${code}`}
          style={{ color: "#111112", fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), fontSize: 17, letterSpacing: 3 }}
        >
          {code}
        </RNText>
      </View>

      <Text className="text-[15px] leading-[22px] text-muted-foreground">
        Print this and stick it on {location.name}. Scanning it with Stash opens this location straight away.
      </Text>
      {problem ? <Notice>{problem}</Notice> : null}

      {Platform.OS === "web" ? (
        <Btn label="Print label" icon={Printer} onPress={print} busy={busy === "print"} />
      ) : (
        <>
          <Btn label="Print label" icon={Printer} onPress={print} busy={busy === "print"} />
          <Btn label="Save or share as PDF" tone="quiet" icon={Share2} onPress={share} busy={busy === "share"} />
        </>
      )}
      <Btn label="Make a new code" tone="ghost" compact icon={RefreshCw} onPress={() => setConfirm(true)} />

      <Dialog
        visible={confirm}
        title="Make a new code?"
        message="The label already printed for this location will stop working. You'll need to print and stick on the new one."
        onClose={() => setConfirm(false)}
        actions={[
          { label: "Make a new code", tone: "primary", onPress: regenerate, busy: regenerating },
          { label: "Keep the current code", onPress: () => setConfirm(false) },
        ]}
      />
    </ScrollView>
  );
}
