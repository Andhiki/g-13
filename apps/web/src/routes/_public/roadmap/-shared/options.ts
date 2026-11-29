import {
  getCurriculum,
  getAcademicRules,
  type AcademicOption,
  type CurriculumId,
} from "@g13/curriculum";
import type { Exposure } from "./exposure";

export type Choice = AcademicOption;
export const interests = (curriculum: CurriculumId): Choice[] =>
  getCurriculum(curriculum)
    .groups.filter((group) => group.kind === "interest")
    .map((group) => ({
      value: group.name,
      label: group.name.replace(/^Lab /, ""),
      detail:
        getAcademicRules(curriculum).interestMode === "laboratory"
          ? "Recommended electives from this laboratory."
          : "Includes required specialization courses.",
    }));

export type { Exposure };

export function exposureOptions(curriculum: CurriculumId) {
  return [
    {
      value: "exchange",
      label: "Student exchange",
      detail: "One semester at the host university.",
    },
    {
      value: "internship",
      label: "International internship",
      detail: getAcademicRules(curriculum).exposure.internshipDetail,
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
      detail: getAcademicRules(curriculum).exposure.doubleDegreeDetail,
    },
    {
      value: "undecided",
      label: "Undecided",
      detail: "Remains an activity that needs planning.",
    },
  ] satisfies (Choice & { value: Exposure })[];
}

export function electiveOptions(curriculum: CurriculumId) {
  return getCurriculum(curriculum).electives.filter(
    (course) =>
      course.code &&
      course.placements.some((p) => p.groupKind === "interest" || p.groupKind === "elective"),
  );
}
