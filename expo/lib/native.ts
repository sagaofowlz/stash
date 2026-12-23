import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

/** Whether this installed copy of the app carries a native part. Always true in the browser, which needs none. */
export function hasNative(moduleName: string): boolean {
  if (Platform.OS === "web") return true;
  return requireOptionalNativeModule(moduleName) != null;
}

export const UPDATE_NEEDED = "This needs the latest version of Stash. Close the app and open it again in a few minutes.";
