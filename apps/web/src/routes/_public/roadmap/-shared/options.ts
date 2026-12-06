import type { AcademicOption, CurriculumEdition } from "@g13/domain/curricula";
import type { Exposure } from "./exposure";

export type Choice = AcademicOption;
export const interests = ({ curriculum, rules }: CurriculumEdition): Choice[] =>
  curriculum.groups
    .filter((group) => group.kind === "interest")
    .map((group) => ({
      value: group.name,
      label: group.name.replace(/^Lab /, ""),
      detail:
        rules.interestMode === "laboratory"
          ? "Recommended electives from this laboratory."
          : "Includes required specialization courses.",
    }));

export type { Exposure };

export function exposureOptions({ rules }: CurriculumEdition) {
  return [
    {
      value: "exchange",
      label: "Student exchange",
      detail: "One semester at the host university.",
    },
    {
      value: "internship",
      label: "International internship",
      detail: rules.exposure.internshipDetail,
    },
    {
      value: "course",
      label: "Short course or workshop",
      detail: "About 1–4 weeks, without reserving a full semester.",
    },
    {
      value: "competition",
      label: "International competition",
      detail: "About 1–8 weeks. Confirm activity evidence with the program.",
    },
    {
      value: "conference",
      label: "International presentation",
      detail: "Paper or poster presentation, about 1 day–1 week.",
    },
    {
      value: "double",
      label: "Double degree",
      detail: rules.exposure.doubleDegreeDetail,
    },
    {
      value: "undecided",
      label: "Undecided",
      detail: "Remains an activity that needs planning.",
    },
  ] satisfies (Choice & { value: Exposure })[];
}

/** Courses the planner may pick as electives: coded, and in an interest or elective group. */
export function electiveOptions({ curriculum }: CurriculumEdition) {
  return curriculum.electives.filter(
    (course) =>
      course.code &&
      course.placements.some((p) => p.groupKind === "interest" || p.groupKind === "elective"),
  );
}
