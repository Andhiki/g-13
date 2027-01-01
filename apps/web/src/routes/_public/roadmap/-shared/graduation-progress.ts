import type { CurriculumCourse } from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import { uncoveredPrerequisiteText } from "@/courses/prerequisite-text";
import type { Activity, PlannedCourse, Roadmap } from "./planner";
import type { PlanningInput } from "./planning-input";
import { passedCredits } from "./progress";
import { totalRoadmapCredits } from "./schedule";

export type CreditCategory = "required" | "interest" | "elective" | "total";
type CreditRow = {
  category: CreditCategory;
  passed: number;
  /** Credits still ahead, without the passed ones. */
  planned: number;
  needed: number;
};
type Milestone = { semester: number; endSemester: number; passed: boolean } & (
  | { kind: "course"; course: CurriculumCourse; requirements: string[] }
  | { kind: "exposure"; activity: Activity }
);

/** What a plan covers of the credits and milestones its edition's rules define. */
export function graduationProgress(plan: Roadmap, { edition, progress }: PlanningInput) {
  const { curriculum, relations, rules } = edition;
  const current = progress?.semester ?? 1;
  const row = (
    category: CreditCategory,
    needed: number,
    courses: PlannedCourse[],
    activities: Activity[] = [],
  ): CreditRow => {
    const passed = passedCredits({ ...plan, courses, activities }, current);
    return {
      category,
      passed,
      planned: totalRoadmapCredits(courses, activities) - passed,
      needed,
    };
  };

  const interest = plan.courses.filter((item) => item.kind === "interest");
  const interestCredits = totalRoadmapCredits(interest);
  const credits = [
    row(
      "required",
      curriculum.requiredCredits,
      plan.courses.filter((item) => item.kind === "required"),
    ),
    ...(interest.length ? [row("interest", interestCredits, interest)] : []),
    row(
      "elective",
      curriculum.totalCredits - curriculum.requiredCredits - interestCredits,
      plan.courses.filter((item) => item.kind === "elective" || item.kind === "internship"),
      plan.activities,
    ),
    row("total", curriculum.totalCredits, plan.courses, plan.activities),
  ];

  const { practicalWorkId, communityService, proposalId, graduationIds } = rules.scheduling;
  const milestoneIds = new Set<string | null | undefined>([
    practicalWorkId,
    communityService?.courseId,
    proposalId,
    ...graduationIds,
  ]);
  const milestones: Milestone[] = [
    ...plan.courses
      .filter((item) => milestoneIds.has(item.course.id))
      .map(({ course, semester, passed = false }) => ({
        kind: "course" as const,
        course,
        semester,
        endSemester: semester,
        passed,
        requirements: uncoveredPrerequisiteText(
          course,
          curriculum.all,
          new Set(relations.filter((r) => r.target === course.id).map((r) => r.source)),
        ),
      })),
    ...plan.activities
      .filter((activity) => activity.id === "exposure")
      .map((activity) => ({
        kind: "exposure" as const,
        activity,
        semester: activity.semester,
        endSemester: activity.endSemester,
        passed: activity.endSemester < current,
      })),
  ].sort((a, b) => a.semester - b.semester);

  return {
    credits,
    milestones,
    unknownCredits: plan.courses.filter((item) => creditsFor(item.course) === null).length,
  };
}
