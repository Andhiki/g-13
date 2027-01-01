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
    const archiveLabel = formatMessage(common, "Exam Archive");
    const archiveUrl = canonicalUrl("/exam");

    let search: { course: string } | undefined;
    let name = archiveLabel;
    let title = formatMessage(common, "examArchiveTitle");
    let url = archiveUrl;
    let description: string;
    let numberOfItems: number;
    const breadcrumbs = [homeBreadcrumb(common), { name: archiveLabel, url: archiveUrl }];

    if (loaderData) {
      const courseName = formatMessage(match.context.examMessages, loaderData.name);
      search = { course: loaderData.id };
      url = canonicalUrl("/exam", search);
      name = formatMessage(common, "{{course}} Exam Papers", { course: courseName });
      title = name;
      description = formatMessage(
        common,
        "Download UGM Computer Science {{course}} midterm (UTS) and final (UAS) exam papers from Himakom, grouped by year for exam prep.",
        { course: courseName },
      );
      numberOfItems = loaderData.years.reduce((total, year) => total + year.papers.length, 0);
      breadcrumbs.push({ name: courseName, url });
    } else {
      const { examCourses } = await import("./exam/-shared/catalog");
      description = formatMessage(
        common,
        "Browse UGM Computer Science midterm (UTS) and final (UAS) exam papers from Himakom, organized by course and year for quick exam preparation.",
      );
      numberOfItems = examCourses.length;
    }

    return publicPageHead({
      pathname: "/exam",
      search,
      title: pageTitle(title, brandName(common)),
      description,
      common,
      breadcrumbs,
      jsonLd: [buildCollectionPageJsonLd({ url, language, name, description, numberOfItems })],
    });
  },
  component: ExamArchivePage,
});
