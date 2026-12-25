import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { searchCourses } from "@/courses/course-utils";

/**
 * Excludes generic placeholder slots (e.g. Kurikulum 2021's unnamed "Slot pilihan" rows).
 * Named choice slots such as "Agama" (`Pilihan agama`) remain selectable.
 */
export function isPlaceholderSlot(course: CurriculumCourse): boolean {
  return (
    course.placements.length > 0 &&
    course.placements.every((placement) => placement.label === "Slot pilihan")
  );
}

/**
 * Every non-placeholder course in the edition, regardless of recommended term placement.
 * Catalog placement is only advisory, so no course is hidden by assumed term availability.
 */
export function pickableCourses(edition: CurriculumEdition): CurriculumCourse[] {
  return edition.curriculum.all.filter((course) => !isPlaceholderSlot(course));
}

/** Searches non-placeholder courses using the shared catalog search helper. */
export function searchPickableCourses(
  edition: CurriculumEdition,
  query: string,
): CurriculumCourse[] {
  const courses = pickableCourses(edition);
  return query.trim() ? searchCourses(courses, query) : courses;
}

export function courseByIdMap(edition: CurriculumEdition): Map<string, CurriculumCourse> {
  return new Map(edition.curriculum.all.map((course) => [course.id, course]));
}
