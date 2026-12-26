import { lastPlanningSemester, semesterCredits } from "./schedule";
import type { Activity, Roadmap } from "./planner";

/** The plan per semester, as both the map's lanes and the list's sections show it. */
export function roadmapSemesters({
  plan,
  target,
  current,
  text,
}: {
  plan: Roadmap;
  target: number;
  /** The student's current semester; absent for a plan from semester 1. */
  current?: number;
  text: (key: string, values?: Record<string, unknown>) => string;
}) {
  const last = Math.min(
    lastPlanningSemester,
    Math.max(1, ...plan.courses.map((x) => x.semester), ...plan.activities.map((x) => x.semester)),
  );
  const suffixOf = (semester: number) => {
    if (current && semester < current) return text(" · passed");
    if (semester === current) return text(" · now");
    return semester > target ? text(" · beyond target") : "";
  };
  return Array.from({ length: last }, (_, index) => {
    const semester = index + 1;
    const activities: Activity[] = plan.activities.filter(
      (a) => a.semester === semester || (semester > a.semester && semester <= a.endSemester),
    );
    if (semester === target) {
      activities.push({
        recommendedCredits: 0,
        id: "graduation",
        title: text("Completion target: {{v0}} semesters", { v0: target }),
        semester,
        endSemester: semester,
        detail: text("Complete all requirements and review the plan notes."),
        fullSemester: false,
      });
    }
    return {
      semester,
      courses: plan.courses.filter((x) => x.semester === semester),
      activities,
      credits: semesterCredits(semester, plan.courses, plan.activities),
      suffix: suffixOf(semester),
    };
  });
}
