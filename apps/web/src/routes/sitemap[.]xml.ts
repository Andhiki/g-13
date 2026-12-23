import { createFileRoute } from "@tanstack/react-router";
import { curriculumCacheHeaders } from "@/cache-policy";
import { buildSitemapEntries, buildSitemapXml, MAX_SITEMAP_URLS } from "@/seo/sitemap";
import { loadCurriculumCatalog } from "@/server/curricula/handler";
import { loadLecturerDirectory } from "@/server/lecturers/handler";
import { examCourses } from "./_public/exam/-shared/catalog";
import { archiveUpdatedAt } from "./_public/exam/-shared/metadata";

function parsePageParam(raw: string | null): number | undefined | null {
  if (raw === null) return undefined;
  if (!/^[1-9]\d*$/.test(raw)) return null;
  return Number.parseInt(raw, 10);
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const page = parsePageParam(new URL(request.url).searchParams.get("page"));
        if (page === null) return new Response("Not Found", { status: 404 });

        const [editions, directory] = await Promise.all([
          loadCurriculumCatalog(),
          loadLecturerDirectory(),
        ]);
        const entries = buildSitemapEntries({
          editions,
          examCourses,
          examUpdatedAt: archiveUpdatedAt,
          lecturers: directory.lecturers,
        });
        if (page !== undefined && page > Math.ceil(entries.length / MAX_SITEMAP_URLS)) {
          return new Response("Not Found", { status: 404 });
        }

        return new Response(buildSitemapXml(entries, { page }), {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            ...curriculumCacheHeaders,
          },
        });
      },
    },
  },
});
