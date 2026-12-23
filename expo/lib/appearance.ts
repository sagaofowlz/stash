import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

export type Appearance = "dark" | "light";

const KEY = "stash.appearance";
// Stash is dark unless the person chooses the light theme.
let current: Appearance = "dark";
const listeners = new Set<() => void>();

function apply(next: Appearance) {
  current = next;
  colorScheme.set(next);
  for (const notify of listeners) notify();
}

/** Reads the saved choice once at launch. */
export async function loadAppearance(): Promise<void> {
  colorScheme.set(current);
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") apply(saved);
  } catch {
    // The default stands.
  }
}

let chosenHere = false;

/** The theme saved with the account, applied unless the person has just picked one on this phone. */
export function applyAccountAppearance(next: Appearance) {
  if (chosenHere || next === current) return;
  apply(next);
  void AsyncStorage.setItem(KEY, next).catch(() => undefined);
}

export function setAppearance(next: Appearance) {
  chosenHere = true;
  if (next === current) return;
  apply(next);
  void AsyncStorage.setItem(KEY, next).catch(() => undefined);
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => current,
    () => current,
  );
}
