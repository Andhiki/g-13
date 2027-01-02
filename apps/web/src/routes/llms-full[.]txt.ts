import { createFileRoute } from "@tanstack/react-router";
import { loadExamArchiveIndex } from "@/agents/exam-index";
import { buildLlmsFullTxt } from "@/agents/llms";
import { curriculumCacheHeaders } from "@/cache-policy";
import { loadCurriculumCatalog } from "@/server/curricula/handler";

export const Route = createFileRoute("/llms-full.txt")({
  server: {
    handlers: {
      GET: async () => {
        const [catalog, examIndex, { questions, sections }] = await Promise.all([
          loadCurriculumCatalog(),
          loadExamArchiveIndex(),
          import("@/routes/_public/faq/-shared/questions"),
        ]);
        const body = buildLlmsFullTxt({
          catalog,
          faqSections: sections,
          faqQuestions: questions,
          examIndex,
        });
        return new Response(body, {
          headers: {
            ...curriculumCacheHeaders,
            "Content-Type": "text/plain; charset=utf-8",
          },
        });
      },
    },
  },
});
