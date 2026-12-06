import type { loadAdminCurriculum } from "@/server/curricula/handler";

export const curriculumSearchFields = ["code", "title", "englishTitle"] as const;

export const curriculumTableColumns = "lg:grid-cols-[148px_minmax(0,1fr)_88px_64px_104px]";

export type AdminCurriculum = Awaited<ReturnType<typeof loadAdminCurriculum>>;
export type AdminCurriculumCourse = AdminCurriculum["courses"][number];

/** The distinct values of a placement field, in source order, such as semesters "3, 5". */
export function placementSummary(
  course: AdminCurriculumCourse,
  field: "semesterLabel" | "credits",
): string {
  const values = course.placements.map((placement) => placement[field]);
  return [...new Set(values.filter((value) => value !== null && value !== ""))].join(", ");
}

/** The source prints prerequisites for the course, but none resolved to a course of the edition. */
export function textOnly(course: AdminCurriculumCourse) {
  return (
    course.prerequisites.length === 0 &&
    course.placements.some(({ prerequisiteRaw }) => !["", "-"].includes(prerequisiteRaw.trim()))
  );
}
