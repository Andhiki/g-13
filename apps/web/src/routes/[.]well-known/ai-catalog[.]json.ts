import { createFileRoute } from "@tanstack/react-router";
import { ardResponse } from "@/agents/ard";

export const Route = createFileRoute("/.well-known/ai-catalog.json")({
  server: {
    handlers: {
      GET: ardResponse,
    },
  },
});
