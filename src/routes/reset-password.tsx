import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { StashPage } from "@/components/StashPage";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password | Stash" },
      { name: "description", content: "Set a new password for your Stash account." },
      { property: "og:title", content: "Choose a new password | Stash" },
      { property: "og:description", content: "Set a new password for your Stash account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

type Stage = "checking" | "ready" | "invalid" | "done";

function ResetPassword() {
  const [stage, setStage] = useState<Stage>("checking");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.get("error") || hash.get("error_code")) {
      setStage("invalid");
      return;
    }
    const arrivedFromEmail = hash.get("type") === "recovery";
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (arrivedFromEmail && session)) setStage("ready");
    });
    // The link is only good for a short while; without a session after a moment it was not a valid one.
    const timer = window.setTimeout(() => {
      void supabase.auth.getSession().then(({ data: current }) => {
        setStage((now) => (now !== "checking" ? now : current.session && arrivedFromEmail ? "ready" : "invalid"));
      });
    }, 2500);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== repeat) {
      setError("The two passwords don't match.");
      return;
    }
    setError(null);
    setSaving(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    if (failure) {
      const text = failure.message.toLowerCase();
      setError(
        text.includes("different")
          ? "Choose a password you haven't used before."
          : text.includes("weak") || text.includes("pwned") || text.includes("leak")
            ? "That password is too easy to guess or has appeared in a data leak. Choose another."
            : "Couldn't save the new password. Ask for a new link in Stash and try again.",
      );
      setSaving(false);
      return;
    }
    // The browser has no reason to stay signed in: Stash is used on the phone.
    await supabase.auth.signOut();
    setStage("done");
    setSaving(false);
  };

  if (stage === "checking") {
    return (
      <StashPage title="One moment">
        <p>Checking your link…</p>
      </StashPage>
    );
  }
  if (stage === "invalid") {
    return (
      <StashPage title="This link has expired">
        <p>Password links work once and only for a short time. Open Stash on your phone, choose “Forgot your password?” and ask for a new one.</p>
      </StashPage>
    );
  }
  if (stage === "done") {
    return (
      <StashPage title="Your password is changed">
        <p>Open Stash on your phone and sign in with your new password.</p>
      </StashPage>
    );
  }

  const field = "border-input bg-secondary text-foreground focus:ring-ring mt-2 block w-full rounded-xl border px-4 py-3 text-base outline-hidden focus:ring-2";
  return (
    <StashPage title="Choose a new password">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <label className="text-muted-foreground block text-sm">
          New password
          <input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
        <label className="text-muted-foreground block text-sm">
          Repeat new password
          <input type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} className={field} />
        </label>
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="bg-primary text-primary-foreground w-full rounded-xl px-4 py-3.5 text-base font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save new password"}
        </button>
      </form>
    </StashPage>
  );
}
