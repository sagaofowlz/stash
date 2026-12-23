import { createFileRoute } from "@tanstack/react-router";

import { StashPage } from "@/components/StashPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy | Stash" },
      { name: "description", content: "What the Stash app keeps about you and your belongings, who can see it, and how to delete it." },
      { property: "og:title", content: "Privacy | Stash" },
      { property: "og:description", content: "What Stash keeps, who can see it, and how to delete it." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <StashPage title="Privacy">
      <h2 className="text-foreground font-display text-xl">What Stash keeps</h2>
      <p>
        Your email address and name, the items, photos, categories, tags and storage locations you add, and the theme you
        choose. Recent searches stay on your phone.
      </p>
      <h2 className="text-foreground font-display text-xl">Who can see it</h2>
      <p>
        Only you. Every item, photo and location is tied to your account, and no other account can read or change it. Stash
        does not sell your data or use it for advertising.
      </p>
      <h2 className="text-foreground font-display text-xl">Camera and photos</h2>
      <p>
        Stash uses the camera only when you photograph an item or scan a box label, and reads only the photos you pick from
        your library.
      </p>
      <h2 className="text-foreground font-display text-xl">Your choices</h2>
      <p>
        In the app you can export everything from Profile, and delete your account with all of its data from Account
        settings at any time.
      </p>
    </StashPage>
  );
}
