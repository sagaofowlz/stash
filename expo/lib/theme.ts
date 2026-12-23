import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Stash's idea: an archivist's catalogue. Obsidian ground, oxblood stamp ink, ivory Caslon lettering, things filed with a label line.
export const palette = {
  light: {
    background: "#f7f3f1",
    foreground: "#1a1416",
    card: "#ffffff",
    cardForeground: "#1a1416",
    primary: "#702c3d",
    primaryForeground: "#faf5f3",
    secondary: "#ece5e2",
    secondaryForeground: "#1a1416",
    muted: "#ece5e2",
    mutedForeground: "#6b6062",
    destructive: "#a82824",
    destructiveForeground: "#ffffff",
    border: "#e0d7d4",
    input: "#ece5e2",
    accent: "#a34b60",
    link: "#702c3d",
  },
  dark: {
    background: "#111112",
    foreground: "#f0e9e6",
    card: "#201b1d",
    cardForeground: "#f0e9e6",
    primary: "#702c3d",
    primaryForeground: "#f0e9e6",
    secondary: "#2a2326",
    secondaryForeground: "#f0e9e6",
    muted: "#2a2326",
    mutedForeground: "#95898b",
    destructive: "#de6e66",
    destructiveForeground: "#111112",
    border: "#332b2e",
    input: "#262022",
    accent: "#a34b60",
    link: "#d68d9d",
  },
} as const;

export const fonts = {
  display: "LibreCaslonText_400Regular",
  displayBold: "LibreCaslonText_700Bold",
  displayItalic: "LibreCaslonText_400Regular_Italic",
  wordmark: "LibreCaslonDisplay_400Regular",
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
