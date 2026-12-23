import { createFileRoute } from "@tanstack/react-router";
import { buildRobotsTxt } from "@/seo/robots";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt({ staging: import.meta.env.MODE === "staging" }), {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control":
              "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
          },
        }),
    },
  },
});
