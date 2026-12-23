import { createFileRoute } from "@tanstack/react-router";
import { buildLlmsTxt } from "@/agents/llms";

const llmsCacheHeaders = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "CDN-Cache-Control": "max-age=86400, stale-if-error=86400",
};

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: () => new Response(buildLlmsTxt(), { headers: llmsCacheHeaders }),
    },
  },
});
