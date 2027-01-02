import { createFileRoute } from "@tanstack/react-router";
import { curriculumCacheHeaders } from "@/cache-policy";
import { getSyllabusTopics } from "@/server/curricula/service";
import { runHandler } from "@/server/runtime";

export const Route = createFileRoute("/api/syllabus-topics")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(await runHandler(getSyllabusTopics), { headers: curriculumCacheHeaders }),
    },
  },
});
