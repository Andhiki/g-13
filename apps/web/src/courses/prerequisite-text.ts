import type { CurriculumCourse } from "@g13/domain/curricula";

function normalizeCourseTitle(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/\s*\(\s*\d+\s*\)\s*/g, " ")
    .replaceAll("*", "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .replaceAll(/[.,;:]+$/g, "");
}

/**
 * The parts of a course's printed prerequisite text that no linked prerequisite covers, such
 * as credit minimums or courses the source names ambiguously. A part naming exactly one course
 * by title is covered when that course is one of `prerequisiteIds`.
 */
export function uncoveredPrerequisiteText(
  course: CurriculumCourse,
  all: readonly CurriculumCourse[],
  prerequisiteIds: ReadonlySet<string>,
): string[] {
  const titles = new Map<string, CurriculumCourse[]>();
  for (const item of all) {
    const key = normalizeCourseTitle(item.title);
    titles.set(key, [...(titles.get(key) ?? []), item]);
  }
  const uncovered = new Set<string>();
  for (const placement of course.placements) {
    for (const part of placement.prerequisiteRaw.split(/[,\n;]+/).map((text) => text.trim())) {
      if (!part || part === "-") continue;
      const matches = part.toLowerCase().includes("sks")
        ? []
        : (titles.get(normalizeCourseTitle(part)) ?? []);
      const [match] = matches;
      if (matches.length !== 1 || !match || !prerequisiteIds.has(match.id)) uncovered.add(part);
    }
  }
  return [...uncovered];
}
