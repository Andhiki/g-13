import type { CurriculumCourse, PrerequisiteRelation } from "@g13/domain/curricula";
import { assignedCoreSemester, creditsFor } from "@/courses/course-utils";
import type { PlanningInput } from "./planning-input";
import { electiveOptions } from "./options";
import { planActivities } from "./activities";
import { finishedIds, openRelations } from "./progress";
import {
  earliestElectiveSemester,
  earliestSemesters,
  electiveSemester,
  lastPlanningSemester,
  scheduleCourses,
  semesterCredits,
  totalRoadmapCredits,
} from "./schedule";
import { findConflicts } from "./conflicts";
import type { Conflict } from "./conflicts";

export type PlannedCourse = {
  course: CurriculumCourse;
  semester: number;
  kind: "required" | "interest" | "elective" | "internship";
  originalId: string;
  /** Passed before the student's current semester. */
  passed?: true;
};
export type Activity = {
  id: string;
  title: string;
  semester: number;
  detail: string;
  fullSemester: boolean;
  recommendedCredits: number;
  endSemester: number;
};
export type Roadmap = {
  courses: PlannedCourse[];
  activities: Activity[];
  relations: readonly PrerequisiteRelation[];
  requiredCredits: number;
  totalCredits: number;
  conflicts: Conflict[];
};

export function buildRoadmap(answers: PlanningInput): Roadmap {
  const { curriculum: data, rules } = answers.edition;
  const relations = openRelations(answers.edition, answers.progress);
  const fromStart = answers.progress
    ? buildRoadmap({ ...answers, progress: null, moves: {} })
    : null;
  const finished =
    fromStart && answers.progress ? finishedIds(fromStart, answers.progress) : new Set<string>();
  const excludedCoreIds = new Set(rules.excludedCoreIds);
  const courses: PlannedCourse[] = data.core
    .filter((course) => !excludedCoreIds.has(course.id))
    .map((course) => ({
      course,
      semester: assignedCoreSemester(course) ?? 1,
      kind: "required",
      originalId: course.id,
    }));
  for (const course of data.electives.filter((course) =>
    course.placements.some((p) => p.section === "interest" && p.group === answers.minat),
  )) {
    courses.push({
      course,
      semester: Math.min(...course.placements.map((p) => p.semester ?? 4)),
      kind: "interest",
      originalId: course.id,
    });
  }
  if (answers.internship.kind === "credited") {
    const course = answers.internship.course;
    courses.push({ course, semester: 6, kind: "internship", originalId: course.id });
  }
  // An elective the student passed counts even when the planner would not recommend it.
  const fixed = new Set<string>(courses.map((item) => item.course.id));
  for (const course of data.electives) {
    if (!finished.has(course.id) || fixed.has(course.id)) continue;
    courses.push({
      course,
      semester: electiveSemester(course),
      kind: "elective",
      originalId: course.id,
    });
  }
  // Nobody records when a course was passed, so it stays where the plan from semester 1 has it.
  const original = new Map(fromStart?.courses.map((item) => [item.course.id, item.semester]));
  for (const item of courses) {
    if (!finished.has(item.course.id)) continue;
    item.passed = true;
    item.semester = original.get(item.course.id) ?? item.semester;
  }
  const preferred = new Set(rules.preferredElectives[answers.minat] ?? []);
  const eligibleElectives = electiveOptions(answers.edition);
  const rank = (course: CurriculumCourse) =>
    rules.interestMode === "specialization"
      ? Number(!preferred.has(course.id))
      : Number(!course.placements.some((p) => p.group === answers.minat));
  const candidates = [...eligibleElectives].sort((a, b) => {
    return (
      rank(a) - rank(b) || electiveSemester(a) - electiveSemester(b) || a.id.localeCompare(b.id)
    );
  });
  const { activities, blocked } = planActivities(answers, finished);
  let total = totalRoadmapCredits(courses, activities);
  const planned = new Set<string>(courses.map((item) => item.course.id));
  const fixedScheduled = scheduleCourses(courses, relations, answers, blocked, activities);
  const semesters = new Map<string, number>(
    fixedScheduled.map((item) => [item.course.id, item.semester]),
  );
  const loads = new Map<number, number>();
  for (let term = 1; term <= lastPlanningSemester; term++) {
    loads.set(term, semesterCredits(term, fixedScheduled, activities));
  }
  const passes: { maxSemester: number; requireFit: boolean }[] = [
    { maxSemester: answers.lulus, requireFit: true },
    ...(answers.lulus < lastPlanningSemester
      ? [{ maxSemester: lastPlanningSemester, requireFit: true }]
      : []),
    { maxSemester: lastPlanningSemester, requireFit: false },
  ];
  for (const { maxSemester, requireFit } of passes) {
    if (total >= data.totalCredits) break;
    for (const course of candidates) {
      if (total >= data.totalCredits) break;
      if (planned.has(course.id)) continue;
      // Moderators can add a prerequisite the plan does not hold; recommend another elective then.
      if (relations.some((r) => r.target === course.id && !planned.has(r.source))) continue;
      const earliest = earliestElectiveSemester(
        course,
        relations,
        semesters,
        answers,
        maxSemester,
        requireFit ? { blocked, loads } : undefined,
      );
      if (earliest === null) continue;
      const credits = creditsFor(course) ?? 0;
      semesters.set(course.id, earliest);
      loads.set(earliest, (loads.get(earliest) ?? 0) + credits);
      planned.add(course.id);
      courses.push({
        course,
        semester: electiveSemester(course),
        kind: "elective",
        originalId: course.id,
      });
      total += credits;
    }
  }
  const options = new Map<string, CurriculumCourse>(
    eligibleElectives.map((course) => [course.id, course]),
  );
  const swaps = new Map<PlannedCourse, CurriculumCourse>();
  for (const item of courses) {
    const course = options.get(answers.ganti[item.originalId] ?? "");
    if (item.kind === "elective" && !item.passed && course) swaps.set(item, course);
  }
  // One swap can take the course another gives up, so drop only those whose course stays taken.
  // A dropped swap keeps its own course, which can rule out another swap.
  let dropped = true;
  while (dropped) {
    dropped = false;
    const taken = new Set<string>(
      courses.flatMap((item) => (swaps.has(item) ? [] : [item.course.id])),
    );
    for (const [item, course] of swaps) {
      if (taken.has(course.id)) {
        swaps.delete(item);
        dropped = true;
      }
      taken.add(course.id);
    }
  }
  for (const [item, course] of swaps) {
    item.course = course;
    item.semester = electiveSemester(course);
  }
  const schedule = (earliest?: ReadonlyMap<string, number>) =>
    scheduleCourses(courses, relations, answers, blocked, activities, earliest);
  // Moves change when the courses are taken, never which ones.
  const unmoved = schedule();
  const scheduled = Object.keys(answers.moves).length
    ? schedule(earliestSemesters(unmoved, answers))
    : unmoved;
  const plan: Roadmap = {
    courses: scheduled,
    activities,
    relations,
    requiredCredits: totalRoadmapCredits(scheduled.filter((x) => x.kind === "required")),
    totalCredits: totalRoadmapCredits(scheduled, activities),
    conflicts: [],
  };
  return { ...plan, conflicts: findConflicts(plan, answers, blocked) };
}
