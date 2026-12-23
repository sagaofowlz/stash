import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { fonts, space } from "@/lib/theme";

/** The frame around sign-in, sign-up and password recovery: the wordmark, one line, then the form. */
export function AuthShell({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          paddingTop: insets.top + space.pause,
          paddingBottom: insets.bottom + space.group,
          paddingHorizontal: space.margin,
        }}
      >
        <RNText
          accessibilityRole="header"
          className="text-foreground"
          style={{ fontFamily: fonts.wordmark, fontSize: 64, lineHeight: 76, letterSpacing: -1.5 }}
        >
          Stash
        </RNText>
        <View className="mb-group mt-stack h-[3px] w-[44px] rounded-full bg-primary" />
        <RNText className="text-foreground" style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34 }}>
          {title}
        </RNText>
        <Text className="mb-group mt-stack text-[15px] leading-[22px] text-muted-foreground">{lead}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
