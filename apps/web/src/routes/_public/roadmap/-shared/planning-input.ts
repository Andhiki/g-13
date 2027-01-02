import type { AcademicOption, CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { electiveOptions, exposureOptions, interests } from "./options";
import type { Exposure } from "./exposure";
import type { CourseStanding, RoadmapSearch } from "./search";

type InternshipOption = AcademicOption & { fullSemester: boolean };
export type Progress = {
  /** The semester the student is in, 2 to 8. */
  semester: number;
  /** Course and activity IDs whose state differs from what the semester implies. */
  changed: Record<string, CourseStanding>;
};
export type PlanningInput = {
  edition: CurriculumEdition;
  interest: string;
  targetGraduationSemester: 7 | 8;
  exposureSemester: 6 | 7;
  electiveReplacements: Record<string, string>;
  /** Null for a plan from semester 1. */
  progress: Progress | null;
  exposure: { kind: "none" } | { kind: Exposure; option: AcademicOption };
  internship:
    | { kind: "none" }
    | { kind: "activity" }
    | { kind: "credited"; option: InternshipOption; course: CurriculumCourse };
};

/**
 * The planner's input once the quiz answers fit an edition in the catalog, or null while an
 * answer is missing or names something that edition does not have.
 */
export function planningInput(
  answers: RoadmapSearch,
  catalog: readonly CurriculumEdition[],
): PlanningInput | null {
  const edition = catalog.find((item) => item.curriculum.id === answers.kurikulum);
  if (!edition || !answers.minat || !answers.iup || !answers.magang) return null;
  const { rules } = edition;
  const exposureOption = exposureOptions(edition).find(
    (option) => option.value === answers.paparan,
  );
  let exposure: PlanningInput["exposure"] = { kind: "none" };
  if (answers.iup === "ya") {
    if (!exposureOption) return null;
    exposure = { kind: exposureOption.value, option: exposureOption };
  }
  if (
    !interests(edition).some((option) => option.value === answers.minat) &&
    !(
      exposure.kind === "double" &&
      rules.doubleDegreeWithoutInterest &&
      answers.minat === "tanpa-minat"
    )
  ) {
    return null;
  }
  let internship: PlanningInput["internship"] = { kind: "none" };
  if (answers.magang === "ya") {
    if (rules.internship.kind === "credited") {
      const option = rules.internship.options.find((option) => option.value === answers.durasi);
      if (!option) return null;
      const course = edition.curriculum.all.find((item) => item.id === option.courseId);
      if (!course) return null;
      internship = { kind: "credited", option, course };
    } else {
      internship = { kind: "activity" };
    }
  }
  const electives = new Set<string>(electiveOptions(edition).map((course) => course.id));
  return {
    edition,
    interest: answers.minat,
    targetGraduationSemester: answers.lulus,
    exposureSemester: answers.semesterPaparan,
    electiveReplacements: Object.fromEntries(
      Object.entries(answers.ganti ?? {})
        .filter(([from, to]) => electives.has(from) && electives.has(to))
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
    progress: answers.semester
      ? {
          semester: answers.semester,
          changed: Object.fromEntries(
            Object.entries(answers.selesai ?? {}).sort(([a], [b]) => a.localeCompare(b)),
          ),
        }
      : null,
    exposure,
    internship,
  };
}
