import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useContext } from "react";

import { supabase } from "../integrations/supabase/client";
import { getAppLinks } from "./api.gen";
import { clearQueries } from "./query";
import { SAMPLE_SESSION, useSampleData } from "./sample-data";
import { useSession as useSupabaseSession } from "./supabase-auth";

const SessionContext = createContext<{ session: Session | null; loading: boolean }>({ session: null, loading: true });

export function SessionProvider({ children }: { children: ReactNode }) {
  return <SessionContext.Provider value={useSupabaseSession()}>{children}</SessionContext.Provider>;
}

const SAMPLE_AUTH = { session: SAMPLE_SESSION, loading: false };

export function useAuth() {
  const real = useContext(SessionContext);
  // Sample-data mode shows a made-up person in place of whoever is signed in.
  return useSampleData() ? SAMPLE_AUTH : real;
}

/** Says what went wrong with sign-in in the person's words. */
export function authMessage(error: unknown): string {
  const text = error instanceof Error ? error.message.toLowerCase() : "";
  if (text.includes("invalid login")) return "That email and password don't match. Check them and try again.";
  if (text.includes("not confirmed")) return "Confirm your email first: open the link we sent you, then sign in.";
  if (text.includes("already registered") || text.includes("already been registered")) {
    return "There is already an account with that email. Sign in instead.";
  }
  if (text.includes("rate limit") || text.includes("too many")) return "Too many tries. Wait a minute and try again.";
  if (text.includes("weak") || text.includes("pwned") || text.includes("leaked")) {
    return "That password is too easy to guess or has appeared in a data leak. Choose a different one.";
  }
  if (text.includes("at least")) return "Choose a password of at least 8 characters.";
  if (text.includes("current password")) return "Your current password isn't right.";
  if (text.includes("network") || text.includes("fetch")) return "No connection. Check your internet and try again.";
  return "That didn't work. Try again in a moment.";
}

async function links() {
  try {
    return await getAppLinks();
  } catch {
    return null;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/** Creates the account. Returns true when the person still has to confirm their email before signing in. */
export async function signUpWithEmail(name: string, email: string, password: string): Promise<boolean> {
  const urls = await links();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: name.trim() },
      ...(urls ? { emailRedirectTo: urls.emailConfirmedUrl } : {}),
    },
  });
  if (error) throw error;
  // An address that already has an account comes back without identities, and no email is sent.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    throw new Error("User already registered");
  }
  return data.session === null;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const urls = await links();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), urls ? { redirectTo: urls.resetPasswordUrl } : {});
  if (error) throw error;
}

export async function changePassword(current: string, next: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: next, current_password: current } as { password: string });
  if (error) throw error;
}

export async function signOutEverywhere(): Promise<void> {
  await supabase.auth.signOut();
  clearQueries();
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
