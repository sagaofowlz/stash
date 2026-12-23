import { hasNative, UPDATE_NEEDED } from "./native";

export interface PreparedPhoto {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

export class PhotoError extends Error {}

const MAX_EDGE = 1600;

/**
 * Lets the person take a photo or choose some, then shrinks each to a JPEG that is quick to send on a phone
 * connection: at most 1600 px on its longer side at 70% quality, around 300 KB.
 */
export async function pickPhotos(source: "camera" | "library", limit: number): Promise<PreparedPhoto[]> {
  if (!hasNative("ExponentImagePicker") || !hasNative("ExpoImageManipulator")) throw new PhotoError(UPDATE_NEEDED);
  const ImagePicker = require("expo-image-picker") as typeof import("expo-image-picker");
  const Manipulator = require("expo-image-manipulator") as typeof import("expo-image-manipulator");

  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new PhotoError("Stash can't use the camera. Allow camera access in Settings, or choose an existing photo.");
    }
  }
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.9,
          allowsMultipleSelection: limit > 1,
          selectionLimit: Math.max(1, limit),
        });
  if (result.canceled) return [];

  const prepared: PreparedPhoto[] = [];
  for (const asset of result.assets.slice(0, Math.max(1, limit))) {
    const longer = Math.max(asset.width, asset.height);
    const resize =
      longer > MAX_EDGE
        ? [{ resize: asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE } }]
        : [];
    const out = await Manipulator.manipulateAsync(asset.uri, resize, {
      compress: 0.7,
      format: Manipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (!out.base64) throw new PhotoError("That photo could not be read. Try another one.");
    prepared.push({ uri: out.uri, base64: out.base64, width: out.width, height: out.height });
  }
  return prepared;
}
