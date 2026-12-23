import type { PrerequisiteRelation } from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import type { Activity, PlannedCourse } from "./planner";
import type { PlanningInput } from "./planning-input";

export const planningLimit = 24;
export const lastPlanningSemester = 8;

/** Total planned credits for one semester, combining courses and recommended activity credits. */
export function semesterCredits(
  term: number,
  courses: readonly PlannedCourse[],
  activities: readonly Activity[] = [],
): number {
  return (
    activities
      .filter((activity) => activity.semester === term)
      .reduce((sum, activity) => sum + activity.recommendedCredits, 0) +
    courses
      .filter((item) => item.semester === term)
      .reduce((sum, item) => sum + (creditsFor(item.course) ?? 0), 0)
  );
}

/** Total planned credits across all courses and activities in a roadmap. */
export function totalRoadmapCredits(
  courses: readonly PlannedCourse[],
  activities: readonly Activity[] = [],
): number {
  return (
    activities.reduce((sum, activity) => sum + activity.recommendedCredits, 0) +
    courses.reduce((sum, item) => sum + (creditsFor(item.course) ?? 0), 0)
  );
}

export function scheduleCourses(
  courses: readonly PlannedCourse[],
  relations: readonly PrerequisiteRelation[],
  answers: PlanningInput,
  blocked: Set<number>,
  activities: readonly Activity[] = [],
): PlannedCourse[] {
  const scheduled = courses.map((item) => ({ ...item }));
  const rules = answers.edition.rules.scheduling;
  const endIds = new Set<string>(rules.graduationIds);
  const earlySemesters = new Map(
    rules.beforeDoubleDegree.map((rule) => [rule.courseId, rule.semester] as const),
  );
  const proposalId = rules.proposalId;
  const internshipSemester = answers.exposure.kind === "internship" ? answers.semesterPaparan : 6;
  for (const item of scheduled) {
    const early = earlySemesters.get(item.course.id);
    if (early !== undefined && answers.exposure.kind !== "double") item.semester = early;
    if (endIds.has(item.course.id)) item.semester = answers.lulus;
    if (item.course.id === proposalId && rules.proposalAfterRequirements) {
      item.semester = answers.lulus - 1;
    }
    if (item.kind === "internship" || item.course.id === rules.practicalWorkId) {
      item.semester = answers.internship.kind !== "none" ? internshipSemester : 6;
    }
    if (
      item.kind === "required" &&
      !endIds.has(item.course.id) &&
      !(item.course.id === rules.practicalWorkId && answers.internship.kind !== "none")
    ) {
      while (item.semester < lastPlanningSemester && blocked.has(item.semester)) item.semester++;
    }
  }
  const fixedCourses = scheduled.filter((x) => x.kind === "required" || x.kind === "internship");
  if (semesterCredits(6, fixedCourses) > planningLimit) {
    const kknIds = new Set<string>(rules.overflowCourseIds);
    for (const item of scheduled.filter((x) => kknIds.has(x.course.id) && x.semester === 6)) {
      item.semester = 7;
      while (blocked.has(item.semester)) item.semester++;
    }
  }
  const placed = scheduled.filter((x) => x.kind === "required" || x.kind === "internship");
  const scheduledById = new Map(scheduled.map((x) => [x.course.id, x]));
  // shortcut: source guidance and resolved course links only; use an academic rules engine when complete offering and equivalency data exist.
  const place = (kind: PlannedCourse["kind"]) => {
    for (const item of prerequisitesFirst(
      linkedFirst(
        scheduled.filter((x) => x.kind === kind),
        relations,
      ),
      relations,
    )) {
      const prereqs = relations
        .filter((r) => r.target === item.course.id)
        .flatMap((r) => {
          const course = scheduledById.get(r.source);
          return course ? [{ course, timing: r.timing }] : [];
        });
      let term = item.semester;
      while (
        term + rules.electiveSemesterStep <= lastPlanningSemester &&
        (blocked.has(term) ||
          semesterCredits(term, placed, activities) + (creditsFor(item.course) ?? 0) >
            planningLimit ||
          prereqs.some(({ course, timing }) =>
            timing === "concurrent" ? course.semester > term : course.semester >= term,
          ))
      ) {
        term += rules.electiveSemesterStep;
      }
      item.semester = Math.min(term, lastPlanningSemester);
      placed.push(item);
    }
  };
  // The proposal follows the interest courses, and electives fill around the final thesis semester.
  place("interest");
  const proposal = scheduled.find((x) => x.course.id === proposalId);
  if (proposal && rules.proposalAfterRequirements) {
    const requirements = scheduled.filter(
      (x) =>
        (x.kind === "required" || x.kind === "interest") &&
        !endIds.has(x.course.id) &&
        x !== proposal,
    );
    proposal.semester = Math.min(
      lastPlanningSemester - 1,
      Math.max(proposal.semester, ...requirements.map((x) => x.semester)),
    );
    while (proposal.semester < lastPlanningSemester - 1 && blocked.has(proposal.semester)) {
      proposal.semester++;
    }
    for (const item of scheduled.filter((x) => endIds.has(x.course.id))) {
      item.semester = Math.min(
        lastPlanningSemester,
        Math.max(item.semester, proposal.semester + 1),
      );
    }
  }
  for (const item of scheduled.filter((x) => endIds.has(x.course.id))) {
    while (item.semester < lastPlanningSemester && blocked.has(item.semester)) item.semester++;
  }
  place("elective");
  return scheduled;
}

/**
 * Puts courses that require, or are required by, another course in the list before the rest.
 * They need two semesters in order, so they choose before the others fill the early ones.
 */
function linkedFirst(items: PlannedCourse[], relations: readonly PrerequisiteRelation[]) {
  const ids = new Set<string>(items.map((x) => x.course.id));
  const linked = new Set<string>(
    relations.flatMap((r) => (ids.has(r.source) && ids.has(r.target) ? [r.source, r.target] : [])),
  );
  return [
    ...items.filter((x) => linked.has(x.course.id)),
    ...items.filter((x) => !linked.has(x.course.id)),
  ];
}

/** Orders courses so each comes after the courses in the list that it requires. */
function prerequisitesFirst(
  items: PlannedCourse[],
  relations: readonly PrerequisiteRelation[],
): PlannedCourse[] {
  const byId = new Map<string, PlannedCourse>(items.map((x) => [x.course.id, x]));
  const visited = new Set<PlannedCourse>();
  const ordered: PlannedCourse[] = [];
  const visit = (item: PlannedCourse) => {
    if (visited.has(item)) return;
    visited.add(item);
    for (const r of relations) {
      if (r.target === item.course.id) {
        const source = byId.get(r.source);
        if (source && source !== item) visit(source);
      }
    }
    ordered.push(item);
  };
  items.forEach(visit);
  return ordered;
}
