import { loadMessages } from "@g13/i18n/messages";
import { createFileRoute } from "@tanstack/react-router";
import { ExamArchivePage } from "./exam/-components/ExamArchivePage";
import { validateArchiveSearch } from "./exam/-shared/search";
import { brandName, formatMessage, homeBreadcrumb, pageTitle, publicPageHead } from "@/seo/head";
import { canonicalUrl } from "@/seo/site";
import { buildCollectionPageJsonLd } from "@/seo/structured-data";

export const Route = createFileRoute("/_public/exam")({
  validateSearch: validateArchiveSearch,
  // Paper metadata is split per course; the root only needs the course index.
  loaderDeps: ({ search }) => ({ course: search.course }),
  beforeLoad: async ({ context }) => ({
    examMessages: await loadMessages(context.language ?? "id", "exam"),
  }),
  // The course index is imported on demand, so other pages do not download it.
  loader: async ({ deps }) => {
    const { loadExamCourse } = await import("./exam/-shared/archive");
    return loadExamCourse(deps.course);
  },
  head: async ({ match, loaderData }) => {
    const common = match.context.common;
    const language = match.context.language ?? "id";
    const brand = brandName(common);
    const archiveLabel = formatMessage(common, "Exam Archive");

    if (loaderData) {
      const courseName = formatMessage(match.context.examMessages, loaderData.name);
      const search = { course: loaderData.id };
      const url = canonicalUrl("/exam", search);
      const page = formatMessage(common, "{{course}} Exam Papers", { course: courseName });
      const description = formatMessage(
        common,
        "Download UGM Computer Science {{course}} midterm (UTS) and final (UAS) exam papers from Himakom, grouped by year for exam prep.",
        { course: courseName },
      );
      const paperCount = loaderData.years.reduce((total, year) => total + year.papers.length, 0);
      return publicPageHead({
        pathname: "/exam",
        search,
        title: pageTitle(page, brand),
        description,
        common,
        breadcrumbs: [
          homeBreadcrumb(common),
          { name: archiveLabel, url: canonicalUrl("/exam") },
          { name: courseName, url },
        ],
        jsonLd: [
          buildCollectionPageJsonLd({
            url,
            language,
            name: page,
            description,
            numberOfItems: paperCount,
          }),
        ],
      });
    }

    const { examCourses } = await import("./exam/-shared/catalog");
    const url = canonicalUrl("/exam");
    const description = formatMessage(
      common,
      "Browse UGM Computer Science midterm (UTS) and final (UAS) exam papers from Himakom, organized by course and year for quick exam preparation.",
    );
    return publicPageHead({
      pathname: "/exam",
      title: pageTitle(archiveLabel, brand),
      description,
      common,
      breadcrumbs: [homeBreadcrumb(common), { name: archiveLabel, url }],
      jsonLd: [
        buildCollectionPageJsonLd({
          url,
          language,
          name: archiveLabel,
          description,
          numberOfItems: examCourses.length,
        }),
      ],
    });
  },
  component: ExamArchivePage,
});
