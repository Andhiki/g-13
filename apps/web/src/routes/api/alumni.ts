import { createFileRoute } from "@tanstack/react-router";
import { alumniDirectoryResponse, loadAlumniDirectory } from "@/server/alumni/service";
import { runHandler } from "@/server/runtime";

export const Route = createFileRoute("/api/alumni")({
  server: {
    handlers: {
      GET: async () => alumniDirectoryResponse(await runHandler(loadAlumniDirectory)),
    },
  },
});
