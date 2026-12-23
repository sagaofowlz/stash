import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Display } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What Stash keeps",
    body: "Your email address and name, the items, photos, categories, tags and storage locations you add, and the theme you choose. Recent searches stay on this phone only.",
  },
  {
    title: "Who can see it",
    body: "Only you. Every item, photo and location is tied to your account, and nobody else's account can read or change it. Stash does not sell your data or use it for advertising.",
  },
  {
    title: "Camera and photos",
    body: "Stash uses the camera only when you take a photo of an item or scan a box label, and reads only the photos you pick from your library.",
  },
  {
    title: "Your choices",
    body: "You can export everything from Profile, and delete your account with all of its data from Account settings at any time.",
  },
];

export default function Privacy() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.group }}
    >
      {SECTIONS.map((section) => (
        <View key={section.title} className="gap-stack">
          <Display size={22}>{section.title}</Display>
          <Text className="text-[17px] leading-[25px] text-muted-foreground">{section.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
