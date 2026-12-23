import { createFileRoute } from "@tanstack/react-router";
import { ardCacheHeaders, buildArdManifest } from "@/agents/ard";

export const Route = createFileRoute("/.well-known/ai-catalog.json")({
  server: {
    handlers: {
      GET: () =>
        Response.json(buildArdManifest(), {
          headers: {
            ...ardCacheHeaders,
            "Content-Type": "application/ai-catalog+json; charset=utf-8",
          },
        }),
    },
  },
});
