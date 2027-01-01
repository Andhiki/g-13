import { createFileRoute } from "@tanstack/react-router";
import { lecturerDirectoryCacheHeaders } from "@/cache-policy";
import { getLecturerDirectory } from "@/server/lecturers/service";
import { runHandler } from "@/server/runtime";

export const Route = createFileRoute("/api/lecturers")({
  server: {
    handlers: {
      GET: async () =>
        Response.json(await runHandler(getLecturerDirectory), {
          headers: lecturerDirectoryCacheHeaders,
        }),
    },
  },
});
