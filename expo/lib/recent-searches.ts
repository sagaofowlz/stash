import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "stash.recent-searches";
const LIMIT = 8;

export async function loadRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string").slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export async function rememberSearch(term: string, existing: string[]): Promise<string[]> {
  const clean = term.trim();
  if (clean.length < 2) return existing;
  const next = [clean, ...existing.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, LIMIT);
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
  return next;
}

export async function clearRecentSearches(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
