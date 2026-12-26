import type { CurriculumCourse, CurriculumEdition } from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import type { PlannedCourse } from "./planner";
import type { PlanningInput } from "./planning-input";
import { getRoadmap } from "./roadmap-cache";
import { semesterCredits } from "./schedule";

/**
 * What the plan holds for one semester, for course registration: its courses, the ones the
 * student's moves took out of it, and the conflicts those moves cause.
 */
export function semesterPlan(input: PlanningInput, semester: number) {
  const plan = getRoadmap(input);
  const unmoved = getRoadmap({ ...input, moves: {} });
  const planned = new Map(plan.courses.map((item) => [item.course.id, item]));
  const known = new Set(unmoved.conflicts.map((conflict) => JSON.stringify(conflict)));
  return {
    plan,
    courses: plan.courses.filter((item) => item.semester === semester),
    // A credited internship already shows as its course.
    activities: plan.activities.filter(
      (activity) =>
        activity.semester === semester &&
        !(input.internship.kind === "credited" && activity.id === "internship"),
    ),
    credits: semesterCredits(semester, plan.courses, plan.activities),
    later: unmoved.courses.flatMap((before) => {
      const item = planned.get(before.course.id);
      return before.semester === semester && item && item.semester > semester ? [item] : [];
    }),
    conflicts: plan.conflicts.filter((conflict) => !known.has(JSON.stringify(conflict))),
  };
}

/** The courses as plain text, one to a line, to have beside SIMASTER. */
export const registrationList = (
  courses: readonly PlannedCourse[],
  name: (course: CurriculumCourse) => string,
) =>
  courses
    .map(({ course }) => `${course.code || "-"} ${name(course)} (${creditsFor(course) ?? 0} SKS)`)
    .join("\n");

/** The course and the ones it is taken together with: community service and its companions. */
export function takenTogether({ rules }: CurriculumEdition, id: string): ReadonlySet<string> {
  const { communityService, overflowCourseIds } = rules.scheduling;
  const packages = [communityService?.companionIds ?? [], overflowCourseIds];
  return new Set([id, ...(packages.find((ids) => ids.includes(id)) ?? [])]);
}
