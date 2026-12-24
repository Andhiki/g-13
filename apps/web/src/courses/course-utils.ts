import type { CurriculumCourse } from "@g13/domain/curricula";
import { queryWords } from "@/text-match";

export function isCore(course: CurriculumCourse) {
  return course.placements.some((placement) => placement.section === "core");
}

function coreSemesters(course: CurriculumCourse) {
  return [
    ...new Set(
      course.placements
        .filter((placement) => placement.section === "core")
        .map((placement) => placement.semester)
        .filter((value): value is number => value !== null),
    ),
  ].sort((a, b) => a - b);
}

export function assignedCoreSemester(course: CurriculumCourse) {
  return coreSemesters(course)[0] ?? null;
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

export function sourceLocation(
  course: CurriculumCourse,
  text: (key: string) => string = (key) => key,
) {
  const locations = new Set<string>();
  for (const placement of course.placements) {
    if (placement.printedPage && placement.pdfPage) {
      locations.add(
        text("Printed p.") +
          " " +
          placement.printedPage +
          " · " +
          text("PDF p.") +
          " " +
          placement.pdfPage,
      );
    } else if (placement.printedPage) {
      locations.add(text("Printed p.") + " " + placement.printedPage);
    } else if (placement.pdfPage) {
      locations.add(text("PDF p.") + " " + placement.pdfPage);
    }
  }
  return [...locations];
}

/** How well a course fits the query, lowest first, or `null` when it does not match. */
function searchRank(course: CurriculumCourse, words: readonly string[]): number | null {
  const phrase = words.join(" ");
  const names = [course.title, course.englishTitle, course.code].map((name) =>
    name.toLocaleLowerCase("id"),
  );
  if (names.includes(phrase)) return 0;
  if (names.some((name) => name.startsWith(phrase))) return 1;
  const titles = names.slice(0, 2).join(" ");
  const titleWords = titles.split(/[^\p{L}\p{N}]+/u);
  if (words.every((word) => titleWords.some((titleWord) => titleWord.startsWith(word)))) return 2;
  if (words.every((word) => titles.includes(word)) || names[2].includes(phrase)) return 3;
  const related = course.placements
    .flatMap((placement) => [placement.group, placement.prerequisiteRaw])
    .join(" ")
    .toLocaleLowerCase("id");
  return related.includes(phrase) ? 4 : null;
}

/**
 * Courses matching `query` by title in either language, code, group or printed prerequisite.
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
      const rank = searchRank(course, words);
      return rank === null ? [] : [{ course, rank }];
    })
    .sort((left, right) => left.rank - right.rank)
    .map(({ course }) => course);
}
