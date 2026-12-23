import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { StashPage } from "@/components/StashPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Stash: remember where you put everything" },
      { name: "description", content: "Stash is the phone app that remembers where you keep your belongings. Photograph them, file them, find them in seconds." },
      { property: "og:title", content: "Stash: remember where you put everything" },
      { property: "og:description", content: "Photograph your belongings, file them in rooms, shelves and boxes, and find anything in seconds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Arrival = "none" | "confirmed" | "expired";

// Stash lives on the phone. This page is where the links in its emails land.
function Index() {
  const navigate = useNavigate();
  const [arrival, setArrival] = useState<Arrival>("none");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.get("type") === "recovery") {
      void navigate({ to: "/reset-password", hash: window.location.hash.replace(/^#/, "") });
      return;
    }
    if (hash.get("error") || hash.get("error_code")) setArrival("expired");
    else if (hash.get("access_token") || hash.get("type") === "signup") setArrival("confirmed");
  }, [navigate]);

  if (arrival === "confirmed") {
    return (
      <StashPage title="Your email is confirmed">
        <p>Open Stash on your phone and sign in with your email and password.</p>
      </StashPage>
    );
  }
  if (arrival === "expired") {
    return (
      <StashPage title="This link has expired">
        <p>Links from Stash emails work once and only for a short time. Open Stash on your phone and ask for a new one.</p>
      </StashPage>
    );
  }
  return (
    <StashPage title="Remember where you put everything">
      <p>
        Stash is a phone app. Photograph your belongings, file them in rooms, closets, shelves and boxes, and find anything
        you own in seconds.
      </p>
      <p>Open Stash on your iPhone or Android phone to use your inventory.</p>
    </StashPage>
  );
}
