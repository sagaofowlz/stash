// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { LibreCaslonDisplay_400Regular } from "@expo-google-fonts/libre-caslon-display";
import {
  LibreCaslonText_400Regular,
  LibreCaslonText_400Regular_Italic,
  LibreCaslonText_700Bold,
} from "@expo-google-fonts/libre-caslon-text";
import { useFonts } from "expo-font";
import { router, Stack, ThemeProvider, useGlobalSearchParams, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useLayoutEffect, useState } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovableApiGate } from "../components/lovable-api-gate";
import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { getProfile } from "../lib/api.gen";
import { applyAccountAppearance, loadAppearance } from "../lib/appearance";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { SAMPLE_PARAM, sampleDataOn, setSampleData } from "../lib/sample-data";
import { SessionProvider, useAuth } from "../lib/session";
import { fonts, navigationThemes, useAppColorScheme, useThemeColors } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const AUTH_SCREENS = new Set(["sign-in", "sign-up", "forgot-password"]);

/** Keeps signed-out people on the sign-in screens and signed-in people out of them. */
function AuthGate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const first = segments[0] as string | undefined;
  // A link with lovable-sample-data=1 shows made-up belongings, for store screenshots; =0 or a restart ends it.
  const sampleParam = useGlobalSearchParams()[SAMPLE_PARAM];
  useEffect(() => {
    if (sampleParam === "1") setSampleData(true);
    else if (sampleParam === "0") setSampleData(false);
  }, [sampleParam]);
  useEffect(() => {
    if (loading) return;
    if (sampleParam === "1" || (sampleParam !== "0" && sampleDataOn())) return;
    const onAuthScreen = first !== undefined && AUTH_SCREENS.has(first);
    if (!session && !onAuthScreen) router.replace("/sign-in");
    else if (session && onAuthScreen) router.replace("/");
  }, [session, loading, first, sampleParam]);

  // The theme chosen on another phone follows the account to this one.
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId || userId === "sample-user") return;
    getProfile()
      .then((profile) => {
        if (profile.theme === "dark" || profile.theme === "light") applyAccountAppearance(profile.theme);
      })
      .catch(() => undefined);
  }, [userId]);
  return null;
}

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();

  const colors = useThemeColors();
  const [appearanceReady, setAppearanceReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    LibreCaslonText_400Regular,
    LibreCaslonText_400Regular_Italic,
    LibreCaslonText_700Bold,
    LibreCaslonDisplay_400Regular,
  });

  useLayoutEffect(() => {
    // Stash opens dark; the person's saved choice of the light theme is applied before the first screen draws.
    loadAppearance().finally(() => setAppearanceReady(true));
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady || !appearanceReady || (!fontsLoaded && !fontError)) return null;

  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.foreground,
    headerShadowVisible: false,
    headerTitleStyle: { fontFamily: fonts.display, fontSize: 19, color: colors.foreground },
    headerBackButtonDisplayMode: "minimal",
  } as const;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                <SessionProvider>
                  <AuthGate />
                  <ExpandHost>
                    <LovableApiGate>
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          ...platformStackOptions,
                          contentStyle: { backgroundColor: colors.background },
                        }}
                      >
                        <Stack.Screen name="(tabs)" />
                        <Stack.Screen name="sign-in" />
                        <Stack.Screen name="sign-up" />
                        <Stack.Screen name="forgot-password" />
                        <Stack.Screen name="item/[id]" options={{ ...header, title: "" }} />
                        <Stack.Screen name="item/form" options={{ ...header, title: "New item" }} />
                        <Stack.Screen name="location/[id]" options={{ ...header, title: "" }} />
                        <Stack.Screen name="location/form" options={{ ...header, title: "New location" }} />
                        <Stack.Screen name="location/label" options={{ ...header, title: "QR label" }} />
                        <Stack.Screen name="pick-location" options={{ ...header, title: "Choose a location" }} />
                        <Stack.Screen name="items" options={{ ...header, title: "Items" }} />
                        <Stack.Screen name="account" options={{ ...header, title: "Account settings" }} />
                        <Stack.Screen name="privacy" options={{ ...header, title: "Privacy" }} />
                      </Stack>
                    </LovableApiGate>
                  </ExpandHost>
                </SessionProvider>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
