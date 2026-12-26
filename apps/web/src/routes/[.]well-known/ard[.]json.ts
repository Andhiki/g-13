import { createFileRoute } from "@tanstack/react-router";
import { ardResponse } from "@/agents/ard";

export const Route = createFileRoute("/.well-known/ard.json")({
  server: {
    handlers: {
      GET: ardResponse,
    },
  },
});
