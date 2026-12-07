import { createFileRoute } from "@tanstack/react-router";
import { curriculumCacheHeaders } from "@/cache-policy";
import { getCurriculumCatalog } from "@/server/curricula/service";
import { runHandler } from "@/server/runtime";

export const Route = createFileRoute("/api/curriculum")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(await runHandler(getCurriculumCatalog), { headers: curriculumCacheHeaders }),
    },
  },
});
