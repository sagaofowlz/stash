import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Boxes, House, type LucideIcon, ScanLine, Search, UserRound } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { hairline, useAppColorScheme, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

const ICONS: Record<string, LucideIcon> = { index: House, stash: Boxes, scan: ScanLine, search: Search, profile: UserRound };
const BAR = 60;
const SCAN = 58;

/** Stash's bottom bar: four quiet places and Scan in the middle, stamped in oxblood and raised a little. */
export function StashTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useToastClearance(BAR);
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        backgroundColor: c.card,
        borderTopWidth: hairline,
        borderTopColor: c.border,
        paddingBottom: insets.bottom,
        paddingLeft: Math.max(insets.left, 8),
        paddingRight: Math.max(insets.right, 8),
      }}
    >
      {state.routes.map((route, i) => {
        const options = descriptors[route.key]?.options;
        const focused = state.index === i;
        const label = options?.title ?? route.name;
        const Icon = ICONS[route.name] ?? House;
        const onPress = () => {
          const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            tick();
            navigateToTab(route.key);
          }
        };
        if (route.name === "scan") {
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel="Scan a box label"
              onPress={onPress}
              style={{ flex: 1, height: BAR, alignItems: "center" }}
            >
              <View
                style={{
                  width: SCAN,
                  height: SCAN,
                  borderRadius: SCAN / 2,
                  marginTop: -18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: c.primary,
                  borderWidth: 3,
                  borderColor: c.card,
                  boxShadow: dark ? "0 6px 16px rgba(0,0,0,0.5)" : "0 6px 16px rgba(112,44,61,0.28)",
                }}
              >
                <Icon size={24} color={c.primaryForeground} strokeWidth={1.9} />
              </View>
              <Text style={{ marginTop: 2, fontSize: 11, fontWeight: "600", color: focused ? c.link : c.mutedForeground }}>
                {label}
              </Text>
            </Pressable>
          );
        }
        const tint = focused ? c.link : c.mutedForeground;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            style={{ flex: 1, height: BAR, alignItems: "center", justifyContent: "center", gap: 3 }}
          >
            <Icon size={22} color={tint} strokeWidth={focused ? 2 : 1.6} />
            <Text style={{ fontSize: 11, fontWeight: focused ? "600" : "500", color: tint }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
