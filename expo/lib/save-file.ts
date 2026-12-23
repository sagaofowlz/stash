import { hasNative, UPDATE_NEEDED } from "./native";

/** Hands a text file to the phone's share sheet, where it can be saved to Files or sent on. */
export async function saveTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  if (!hasNative("ExpoSharing")) throw new Error(UPDATE_NEEDED);
  const { File, Paths } = require("expo-file-system") as typeof import("expo-file-system");
  const Sharing = require("expo-sharing") as typeof import("expo-sharing");
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
}
