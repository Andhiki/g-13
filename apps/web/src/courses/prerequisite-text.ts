import type { CurriculumCourse } from "@g13/domain/curricula";

function normalizeCourseTitle(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/\s*\(\s*(?:semester\s+)?\d+\s*\)\s*/g, " ")
    .replaceAll("*", "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .replaceAll(/[.,;:]+$/g, "");
}

/**
 * Names the official tables print for a course under another title: abbreviations and an
 * old name. Written the way `normalizeCourseTitle` leaves them.
 */
const printedNames = new Map([
  ["aljabar linier fndmt", "aljabar linier fundamental"],
  ["integral dan pde", "integral dan persamaan diferensial"],
  ["metode rpl", "metode rekayasa perangkat lunak"],
  ["probabilitas dan proses stokastik", "probabilitas dan proses stokastika"],
  ["probabilitas dan statistik", "probabilitas dan statistika"],
  ["sistem pengoperasioan", "sistem operasi"],
  ["workshop implementasi rpl", "workshop implementasi rancangan perangkat lunak"],
]);

/**
 * Where one printed prerequisite ends: a comma, semicolon or line break; a semester number or a
 * star before the next title; and "dan" after a star, since titles hold a "dan" of their own.
 */
const separator = /[,\n;]+|(?<=\(\d\)\*?)\s+(?=\p{Lu})|(?<=\*)\s+dan\s+/u;

/**
 * The parts of a course's printed prerequisite text that no linked prerequisite covers, such
 * as credit minimums or courses the source names ambiguously. A part naming exactly one course,
 * by either title or a name in `printedNames`, is covered when that course is one of
 * `prerequisiteIds`.
 */
export function uncoveredPrerequisiteText(
  course: CurriculumCourse,
  all: readonly CurriculumCourse[],
  prerequisiteIds: ReadonlySet<string>,
): string[] {
  const titles = new Map<string, Set<string>>();
  for (const item of all) {
    for (const title of [item.title, item.englishTitle]) {
      const key = normalizeCourseTitle(title);
      titles.set(key, (titles.get(key) ?? new Set()).add(item.id));
    }
  }
  const uncovered = new Set<string>();
  for (const placement of course.placements) {
    for (const part of placement.prerequisiteRaw.split(separator).map((text) => text.trim())) {
      if (!part || part === "-") continue;
      const name = normalizeCourseTitle(part);
      const matches = name.includes("sks")
        ? []
        : [...(titles.get(printedNames.get(name) ?? name) ?? [])];
      const [match] = matches;
      if (matches.length !== 1 || !match || !prerequisiteIds.has(match)) uncovered.add(part);
    }
  }
  return [...uncovered];
}
