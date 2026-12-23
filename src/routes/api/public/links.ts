import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { siteUrl } from "@/lib/stash.server";

export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAppLinks",
        public: true,
        output: z.object({ resetPasswordUrl: z.string(), emailConfirmedUrl: z.string(), privacyUrl: z.string() }),
        handler: ({ request }) => {
          const base = siteUrl(request);
          return {
            resetPasswordUrl: `${base}/reset-password`,
            emailConfirmedUrl: `${base}/`,
            privacyUrl: `${base}/privacy`,
          };
        },
      }),
    ),
  },
});
