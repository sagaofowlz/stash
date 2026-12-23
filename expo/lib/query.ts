import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "./api.gen";
import { sampleQuery, useSampleData } from "./sample-data";
import { supabase } from "../integrations/supabase/client";

const cache = new Map<string, unknown>();
const mounted = new Map<string, Set<() => void>>();

/** Re-reads every list or detail on screen whose key starts with one of the prefixes; all of them when none is given. */
export function invalidate(...prefixes: string[]) {
  for (const key of [...cache.keys()]) {
    if (prefixes.length === 0 || prefixes.some((p) => key.startsWith(p))) {
      if (!mounted.get(key)?.size) cache.delete(key);
    }
  }
  for (const [key, refetchers] of mounted) {
    if (prefixes.length === 0 || prefixes.some((p) => key.startsWith(p))) {
      for (const refetch of refetchers) refetch();
    }
  }
}

export function clearQueries() {
  cache.clear();
}

export function setQueryData<T>(key: string, data: T) {
  cache.set(key, data);
  for (const refetch of mounted.get(key) ?? []) refetch();
}

export interface QueryResult<T> {
  data: T | undefined;
  /** True only while there is nothing to show yet. */
  loading: boolean;
  failed: boolean;
  refreshing: boolean;
  refetch: () => void;
  refresh: () => void;
}

/** Reads through the API: shows what it last had at once, reads again when the screen comes into view. */
export function useQuery<T>(realKey: string | null, realFetcher: () => Promise<T>): QueryResult<T> {
  // In sample-data mode every read answers with made-up records, kept apart from the account's own.
  const sample = useSampleData();
  const key = sample && realKey ? `sample:${realKey}` : realKey;
  const fetcher = sample && realKey ? () => sampleQuery(realKey) as Promise<T> : realFetcher;
  const [, bump] = useState(0);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(fetcher);
  latest.current = fetcher;
  const run = useRef(0);

  const refetch = useCallback(() => {
    if (!key) return;
    const id = ++run.current;
    latest
      .current()
      .then((data) => {
        if (id !== run.current) return;
        cache.set(key, data);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (id !== run.current) return;
        // A session that ran out sends the person back to sign in instead of showing a broken screen.
        if (error instanceof ApiError && error.status === 401) void supabase.auth.signOut();
        setFailed(true);
      })
      .finally(() => {
        if (id !== run.current) return;
        setRefreshing(false);
        bump((n) => n + 1);
      });
  }, [key]);

  useEffect(() => {
    if (!key) return;
    let set = mounted.get(key);
    if (!set) {
      set = new Set();
      mounted.set(key, set);
    }
    set.add(refetch);
    return () => {
      set.delete(refetch);
    };
  }, [key, refetch]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const data = key ? (cache.get(key) as T | undefined) : undefined;
  return {
    data,
    loading: data === undefined && !failed,
    failed: failed && data === undefined,
    refreshing,
    refetch,
    refresh: () => {
      setRefreshing(true);
      refetch();
    },
  };
}

/** The message to show when a write fails: the server's own words for a rule it refused, a plain line otherwise. */
export function failureMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401 && error.message) {
    return error.message;
  }
  return fallback;
}
