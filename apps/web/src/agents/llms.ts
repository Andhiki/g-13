import type { CurriculumEdition } from "@g13/domain/curricula";
import { canonicalUrl, siteOrigin } from "@/seo/site";
import { courseLabels, creditsFor, requirementText, semesterLabel } from "@/courses/course-utils";

export type ExamArchiveIndexEntry = {
  id: string;
  name: string;
  years: string[];
};

export type FaqQuestionEntry = {
  section: string;
  question: string;
  answer: string;
};

export type FaqSectionEntry = {
  id: string;
  title: string;
};

/**
 * Concise `/llms.txt` index following https://llmstxt.org/.
 * Every URL uses `siteOrigin` / `canonicalUrl` from `@/seo/site`.
 */
export function buildLlmsTxt(): string {
  const lines = [
    "# CS UGM — Everything CS UGM",
    "",
    "> An unofficial student guide to Universitas Gadjah Mada (UGM) Computer Science: 2021 and 2026 curricula, course prerequisites, personal study roadmap planner, Himakom UGM exam archive, lecturer reviews, and alumni directory.",
    "",
    "This site is bilingual (Indonesian default, English available via the language toggle) and is maintained by students, not as an official university publication. All canonical pages live under " +
      siteOrigin +
      " without trailing slashes.",
    "",
    "## Guide & Tools",
    "",
    `- [Curriculum Map](${canonicalUrl("/")}): Interactive prerequisite graph and searchable course catalog for the 2021 and 2026 UGM Computer Science curricula.`,
    `- [Curriculum Comparison](${canonicalUrl("/compare")}): Read-only diff comparing Curriculum 2021 (rev. 2023) and Curriculum 2026 — added, removed, changed, unchanged, and unlinked courses.`,
    `- [Study Roadmap Planner](${canonicalUrl("/roadmap")}): Personalized semester-by-semester study plan builder covering specializations, internships, IUP international exposure, and target graduation term.`,
    `- [Exam Archive](${canonicalUrl("/exam")}): Past UTS and UAS exam papers provided by Himakom UGM, indexed by course and year.`,
    `- [FAQ](${canonicalUrl("/faq")}): Frequently asked questions on SKS graduation requirements, specializations, thesis (TA) stages, and 2021-to-2026 curriculum transition rules.`,
    `- [Privacy Notice](${canonicalUrl("/privacy")}): Data processing, external services, cookies, browser storage, rate-limit hashing, retention, and contact channels.`,
    `- [Learning Resources](${canonicalUrl("/resources")}): Curated study references and helpful links for CS UGM students.`,
    `- [Lecturer Reviews](${canonicalUrl("/lecturers")}): Student-submitted reviews and ratings for CS UGM lecturers and the courses they teach.`,
    `- [Alumni](${canonicalUrl("/alumni")}): Highlights of where CS UGM graduates work and study.`,
    `- [Alumni Directory](${canonicalUrl("/alumni/all")}): Searchable full list of CS UGM alumni entries.`,
    "",
    "## Machine-Readable Data",
    "",
    `- [Curriculum Catalog JSON](${canonicalUrl("/api/curriculum")}): Public GET JSON endpoint returning every curriculum edition, its courses, placements, academic rules, and prerequisite graph.`,
    `- [Alumni Directory JSON](${canonicalUrl("/api/alumni")}): Public GET JSON endpoint returning the alumni directory data.`,
    `- [Sitemap](${canonicalUrl("/sitemap.xml")}): XML sitemap listing public pages, curriculum course URLs, exam archive course URLs, and lecturer profiles.`,
    "",
    "## Agent Discovery & Full Context",
    "",
    `- [Full Markdown Reference](${canonicalUrl("/llms-full.txt")}): Complete Markdown export of every curriculum edition's courses and prerequisites, the full FAQ, and the exam archive index (course to available years).`,
    `- [ARD AI Catalog](${canonicalUrl("/.well-known/ai-catalog.json")}): Agentic Resource Discovery (ARD) v0.91 manifest listing this site's resources and WebMCP tools.`,
    `- [ARD Manifest Alias](${canonicalUrl("/.well-known/ard.json")}): Identical copy of the ARD manifest at the alternate well-known path.`,
    "",
    "## Notes",
    "",
    "- Course detail deep links follow `/?kurikulum=<edition>&mk=<courseId>` (for example `/?kurikulum=2026&mk=<courseId>`).",
    "- Exam archive course deep links follow `/exam?course=<courseId>`.",
    "- Authentication and moderation routes (`/api/auth/*`, `/dashboard`) are private and omitted from this index.",
    "",
  ];

  return lines.join("\n");
}

function formatCourseLine(
  curriculumId: string,
  course: CurriculumEdition["curriculum"]["all"][number],
  prerequisites: string[],
): string {
  const title =
    course.englishTitle && course.englishTitle !== course.title
      ? `${course.title} (${course.englishTitle})`
      : course.title;
  const code = course.code || "—";
  const credits = creditsFor(course);
  const creditsLabel = credits !== null ? `${credits} SKS` : "—";
  const semester = semesterLabel(course);
  const categories = courseLabels(course).join(", ");
  const groups = [
    ...new Set(course.placements.map((placement) => placement.group).filter(Boolean)),
  ].join(", ");
  const rawPrerequisites = requirementText(course);
  const prereqText = prerequisites.length
    ? prerequisites.join("; ")
    : rawPrerequisites.length
      ? rawPrerequisites.join("; ")
      : "None";
  const link = canonicalUrl("/", { kurikulum: curriculumId, mk: course.id });

  const parts = [
    `- [${code} — ${title}](${link})`,
    `Credits: ${creditsLabel}`,
    semester,
    categories ? `Category: ${categories}` : null,
    groups ? `Group: ${groups}` : null,
    `Prerequisites: ${prereqText}`,
  ].filter((part): part is string => part !== null);

  return parts.join(" | ");
}

/**
 * Full Markdown rendering of curricula, FAQ, and exam archive index for `/llms-full.txt`.
 */
export function buildLlmsFullTxt({
  catalog,
  faqSections,
  faqQuestions,
  examIndex,
}: {
  catalog: readonly CurriculumEdition[];
  faqSections: readonly FaqSectionEntry[];
  faqQuestions: readonly FaqQuestionEntry[];
  examIndex: readonly ExamArchiveIndexEntry[];
}): string {
  const lines: string[] = [
    "# CS UGM — Full Reference for LLMs",
    "",
    "> Unofficial student guide to Universitas Gadjah Mada (UGM) Computer Science: full course listings and prerequisites for every curriculum edition, complete FAQ, and exam archive index.",
    "",
    `Canonical site: ${siteOrigin}`,
    `Summary index: ${canonicalUrl("/llms.txt")}`,
    `Curriculum JSON API: ${canonicalUrl("/api/curriculum")}`,
    `ARD catalog: ${canonicalUrl("/.well-known/ai-catalog.json")}`,
    "",
  ];

  // Curricula
  lines.push("## Curricula", "");
  for (const edition of catalog) {
    const { curriculum, relations } = edition;
    const courseById = new Map(curriculum.all.map((course) => [course.id, course]));
    const prereqsByTarget = new Map<string, string[]>();

    for (const relation of relations) {
      const source = courseById.get(relation.source);
      const label = source
        ? source.code
          ? `${source.code} ${source.title}`
          : source.title
        : relation.source;
      const suffix = relation.timing === "concurrent" ? " (concurrent)" : "";
      const list = prereqsByTarget.get(relation.target) ?? [];
      list.push(`${label}${suffix}`);
      prereqsByTarget.set(relation.target, list);
    }

    lines.push(
      `### ${curriculum.edition} (${curriculum.id})`,
      "",
      curriculum.summary,
      "",
      `- Required credits: ${curriculum.requiredCredits} SKS`,
      `- Total listed credits: ${curriculum.totalCredits} SKS`,
      `- Courses listed: ${curriculum.all.length}`,
      curriculum.sourceUrl
        ? `- Source: [${curriculum.sourceTitle}](${curriculum.sourceUrl})`
        : `- Source: ${curriculum.sourceTitle}`,
      "",
    );

    if (curriculum.readingNotes.length > 0) {
      lines.push("Notes:");
      for (const note of curriculum.readingNotes) {
        lines.push(`- ${note}`);
      }
      lines.push("");
    }

    for (const course of curriculum.all) {
      lines.push(formatCourseLine(curriculum.id, course, prereqsByTarget.get(course.id) ?? []));
    }
    lines.push("");
  }

  // FAQ
  lines.push("## FAQ", "");
  for (const section of faqSections) {
    const sectionItems = faqQuestions.filter((item) => item.section === section.id);
    if (sectionItems.length === 0) continue;
    lines.push(`### ${section.title}`, "");
    for (const item of sectionItems) {
      lines.push(`#### ${item.question}`, "", item.answer, "");
    }
  }

  // Exam archive index
  lines.push(
    "## Exam Archive Index",
    "",
    `Past UTS and UAS papers provided by Himakom UGM. Browse interactively at ${canonicalUrl("/exam")}.`,
    "",
  );
  const sortedExamIndex = [...examIndex].sort((a, b) => a.name.localeCompare(b.name, "id"));
  for (const course of sortedExamIndex) {
    const url = canonicalUrl("/exam", { course: course.id });
    const years = course.years.length ? course.years.join(", ") : "No years listed";
    lines.push(`- [${course.name}](${url}): ${years}`);
  }
  lines.push("");

  return lines.join("\n");
}
