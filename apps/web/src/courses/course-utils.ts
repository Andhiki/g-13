import type { CurriculumCourse } from "@g13/domain/curricula";
import { queryWords } from "@/text-match";
import { otherCourseNames } from "./short-names";

export function isCore(course: CurriculumCourse) {
  return course.placements.some((placement) => placement.section === "core");
}

export function assignedCoreSemester(course: CurriculumCourse): number | null {
  let earliest: number | null = null;
  for (const placement of course.placements) {
    if (placement.section !== "core" || placement.semester === null) continue;
    if (earliest === null || placement.semester < earliest) earliest = placement.semester;
  }
  return earliest;
}

export function creditsFor(course: CurriculumCourse) {
  return course.placements.find((placement) => placement.credits !== null)?.credits ?? null;
}

export function courseLabels(course: CurriculumCourse) {
  return [...new Set(course.placements.map((placement) => placement.label).filter(Boolean))];
}

/** Every numbered semester the course is placed in, in order. */
export function placementSemesters(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .map((placement) => placement.semester)
        .filter((value): value is number => value !== null),
    ),
  ].sort((a, b) => a - b);
}

export function semesterLabel(
  course: CurriculumCourse,
  text: (key: string, values?: Record<string, unknown>) => string = (key) => key,
) {
  const terms = [
    ...new Set(course.placements.map((placement) => placement.semesterLabel).filter(Boolean)),
  ];
  return terms.length
    ? "Semester " + terms.map((term) => text(term)).join(" / ")
    : text("Semester unspecified");
}

export function requirementText(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .map((placement) => placement.prerequisiteRaw)
        .filter((item) => item && item !== "-"),
    ),
  ];
}

export function sourceLocation(course: CurriculumCourse, text: (key: string) => string) {
  const locations = new Set<string>();
  for (const placement of course.placements) {
    const parts = [
      placement.printedPage ? `${text("Printed p.")} ${placement.printedPage}` : "",
      placement.pdfPage ? `${text("PDF p.")} ${placement.pdfPage}` : "",
    ].filter(Boolean);
    if (parts.length > 0) locations.add(parts.join(" · "));
  }
  return [...locations];
}

export function syllabusPoints(text: string): string[] {
  const numbered = /^1\.\s/.test(text);
  return text
    .split(numbered ? /;\s*|(?:^|\s)\d+\.\s+/ : /;\s*/)
    .map((point) => point.trim())
    .filter(Boolean);
}

export function formatLecturerRatingSummary(
  lecturer: { reviewCount: number; overallAverage: number | null },
  text: (key: string, values?: Record<string, unknown>) => string,
  options: { emptyLabel?: string } = {},
) {
  const average = lecturer.reviewCount > 0 ? lecturer.overallAverage : null;
  const ratingLabel = text("Rating for this course: {{rating}}", {
    rating:
      lecturer.overallAverage === null
        ? text("Not rated")
        : `${lecturer.overallAverage.toFixed(1)}/5`,
  });
  const reviewCountLabel =
    lecturer.reviewCount === 0 && options.emptyLabel
      ? text(options.emptyLabel)
      : text(lecturer.reviewCount === 1 ? "{{count}} review" : "{{count}} reviews", {
          count: lecturer.reviewCount,
        });
  return { average, ratingLabel, reviewCountLabel };
}

/** How well a course fits the query, lowest first, or `null` when it does not match. */
export function courseSearchRank(
  course: CurriculumCourse,
  words: readonly string[],
): number | null {
  const phrase = words.join(" ");
  const names = [course.title, course.englishTitle, course.code].map((name) =>
    name.toLocaleLowerCase("id"),
  );
  if (names.includes(phrase)) return 0;
  const other = otherCourseNames([course.title, course.englishTitle]);
  if (other.names.includes(phrase)) return 1;
  if (names.some((name) => name.startsWith(phrase))) return 2;
  const titles = names.slice(0, 2).join(" ");
  const titleWords = [
    ...titles.split(/[^\p{L}\p{N}]+/u),
    ...[...other.names, ...other.mentions].flatMap((name) => name.split(" ")),
  ];
  if (words.every((word) => titleWords.some((titleWord) => titleWord.startsWith(word)))) return 3;
  if (words.every((word) => titles.includes(word)) || names[2].includes(phrase)) return 4;
  const related = course.placements
    .flatMap((placement) => [placement.group, placement.prerequisiteRaw])
    .join(" ")
    .toLocaleLowerCase("id");
  return related.includes(phrase) ? 5 : null;
}

/**
 * Courses matching `query` by title in either language, short name, code, group or printed
 * prerequisite.
 * Title words match in any order. Courses named like the query come before courses that only
 * mention it as a prerequisite; equal matches keep the order of `courses`.
 */
export function searchCourses(
  courses: readonly CurriculumCourse[],
  query: string,
): CurriculumCourse[] {
  const words = queryWords(query, "id");
  if (!words.length) return [];
  return courses
    .flatMap((course) => {
      const rank = courseSearchRank(course, words);
      return rank === null ? [] : [{ course, rank }];
    })
    .sort((left, right) => left.rank - right.rank)
    .map(({ course }) => course);
}
