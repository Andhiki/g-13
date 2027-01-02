import type { CurriculumCourse, PrerequisiteRelation } from "@g13/domain/curricula";
import { assignedCoreSemester, creditsFor } from "@/courses/course-utils";
import type { Activity, PlannedCourse } from "./planner";
import type { PlanningInput } from "./planning-input";

export const planningLimit = 24;
export const lastPlanningSemester = 8;

type SchedulingRules = PlanningInput["edition"]["rules"]["scheduling"];

function flexibleCourseIds(rules: SchedulingRules) {
  return new Set<string | null | undefined>([
    ...rules.graduationIds,
    ...rules.overflowCourseIds,
    ...(rules.communityService?.companionIds ?? []),
    rules.communityService?.courseId,
    rules.proposalId,
    rules.practicalWorkId,
  ]);
}

/** Courses that follow the graduation target or the internship, not their own semester. */
function followerIds(answers: PlanningInput) {
  const rules = answers.edition.rules.scheduling;
  return new Set<string | null>([
    ...rules.graduationIds,
    ...(rules.proposalAfterRequirements ? [rules.proposalId] : []),
    ...(answers.internship.kind === "none" ? [] : [rules.practicalWorkId]),
  ]);
}

/** Whether the student can move an open course later. */
export const isMovable = (item: PlannedCourse, answers: PlanningInput) =>
  !item.passed && item.kind !== "internship" && !followerIds(answers).has(item.course.id);

/**
 * The first semester each course may take once the student has moved some later: where the plan
 * without the moves has it, so nothing comes forward to fill a gap, or where they moved it to.
 */
export function earliestSemesters(
  unmoved: readonly PlannedCourse[],
  answers: PlanningInput,
): ReadonlyMap<string, number> {
  const earliest = new Map<string, number>(unmoved.map((item) => [item.course.id, item.semester]));
  const fixed = followerIds(answers);
  if (answers.internship.kind === "credited") fixed.add(answers.internship.course.id);
  for (const [id, semester] of Object.entries(answers.moves)) {
    if (!fixed.has(id)) earliest.set(id, Math.max(earliest.get(id) ?? 1, semester));
  }
  return earliest;
}

/** The first semester a course may take, counting from the student's current one. */
const openFrom = (id: string, answers: PlanningInput, earliest: ReadonlyMap<string, number>) =>
  Math.max(answers.progress?.semester ?? 1, earliest.get(id) ?? 1);

/** Whether a prerequisite taken in `sourceSemester` satisfies a course in `targetSemester`. */
export function prerequisiteSatisfied(
  sourceSemester: number,
  targetSemester: number,
  timing: PrerequisiteRelation["timing"],
) {
  return timing === "concurrent"
    ? sourceSemester <= targetSemester
    : sourceSemester < targetSemester;
}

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

/** The earliest semester an elective is listed in; one without a semester counts as 5. */
export const electiveSemester = (course: CurriculumCourse) =>
  Math.min(...course.placements.map((p) => p.semester ?? 5));

/** The first semester from `from` on that `semester` reaches in steps of `step`. */
function firstOpenSemester(semester: number, step: number, from: number) {
  let term = semester;
  while (term < from) term += step;
  return term;
}

/**
 * The first semester up to `maxSemester` an elective can take after the courses it requires,
 * whose semesters are in `semesters`, or null when none is left. When `fit` is provided, the
 * semester must also be unblocked and hold the course within the planning credit limit.
 */
export function earliestElectiveSemester(
  course: CurriculumCourse,
  relations: readonly PrerequisiteRelation[],
  semesters: ReadonlyMap<string, number>,
  answers: PlanningInput,
  maxSemester: number,
  fit?: { blocked: ReadonlySet<number>; loads: ReadonlyMap<number, number> },
): number | null {
  const step = answers.edition.rules.scheduling.electiveSemesterStep;
  const credits = creditsFor(course) ?? 0;
  const sources = relations.filter((r) => r.target === course.id);
  for (
    let term = firstOpenSemester(electiveSemester(course), step, answers.progress?.semester ?? 1);
    term <= maxSemester;
    term += step
  ) {
    if (fit && (fit.blocked.has(term) || (fit.loads.get(term) ?? 0) + credits > planningLimit)) {
      continue;
    }
    if (sources.every((r) => prerequisiteSatisfied(semesters.get(r.source) ?? 0, term, r.timing))) {
      return term;
    }
  }
  return null;
}

/**
 * How many semesters apart a course can be planned. A required course left behind waits a year,
 * when the next cohort takes it. The thesis, community service and Practical Work can start in
 * any semester.
 */
export function semesterStep(item: PlannedCourse, answers: PlanningInput) {
  const rules = answers.edition.rules.scheduling;
  if (item.kind === "elective" || item.kind === "interest") return rules.electiveSemesterStep;
  return item.kind === "internship" || flexibleCourseIds(rules).has(item.course.id) ? 1 : 2;
}

export function scheduleCourses(
  courses: readonly PlannedCourse[],
  relations: readonly PrerequisiteRelation[],
  answers: PlanningInput,
  blocked: Set<number>,
  activities: readonly Activity[] = [],
  earliest: ReadonlyMap<string, number> = new Map(),
): PlannedCourse[] {
  const current = answers.progress?.semester ?? 1;
  const all = courses.map((item) =>
    item.passed ? { ...item, semester: Math.min(item.semester, current - 1) } : { ...item },
  );
  const scheduled = all.filter((item) => !item.passed);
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
  let placed: PlannedCourse[] = [];
  const scheduledById = new Map(all.map((x) => [x.course.id, x]));
  // shortcut: source guidance and resolved course links only; use an academic rules engine when complete offering and equivalency data exist.
  const moved = (item: PlannedCourse) => earliest.size > 0 && item.course.id in answers.moves;
  const place = (kind: PlannedCourse["kind"]) => {
    const items = linkedFirst(
      scheduled.filter((x) => x.kind === kind),
      relations,
    );
    // A course the student moved chooses last, so it looks for room and crowds nothing else out.
    for (const item of prerequisitesFirst(
      [...items.filter((x) => !moved(x)), ...items.filter(moved)],
      relations,
    )) {
      const prereqs = relations
        .filter((r) => r.target === item.course.id)
        .flatMap((r) => {
          const course = scheduledById.get(r.source);
          return course ? [{ course, timing: r.timing }] : [];
        });
      let term = firstOpenSemester(
        item.semester,
        rules.electiveSemesterStep,
        openFrom(item.course.id, answers, earliest),
      );
      while (
        term + rules.electiveSemesterStep <= lastPlanningSemester &&
        (blocked.has(term) ||
          semesterCredits(term, placed, activities) + (creditsFor(item.course) ?? 0) >
            planningLimit ||
          prereqs.some(
            ({ course, timing }) => !prerequisiteSatisfied(course.semester, term, timing),
          ))
      ) {
        term += rules.electiveSemesterStep;
      }
      item.semester = Math.min(term, lastPlanningSemester);
      placed.push(item);
    }
  };
  const proposal = rules.proposalAfterRequirements
    ? scheduled.find((x) => x.course.id === proposalId)
    : undefined;
  const thesis = scheduled.filter((x) => endIds.has(x.course.id));
  // The proposal follows the interest courses, and electives fill around the final thesis semester.
  const placeBeforeElectives = () => {
    if (answers.progress) catchUp(scheduled, relations, answers, blocked, activities, earliest);
    placed = scheduled.filter((x) => x.kind === "required" || x.kind === "internship");
    place("interest");
    if (proposal) {
      const requirements = scheduled.filter(
        (x) =>
          (x.kind === "required" || x.kind === "interest") &&
          !endIds.has(x.course.id) &&
          x !== proposal,
      );
      proposal.semester = Math.max(
        current,
        Math.min(
          lastPlanningSemester - 1,
          Math.max(proposal.semester, ...requirements.map((x) => x.semester)),
        ),
      );
      while (proposal.semester < lastPlanningSemester - 1 && blocked.has(proposal.semester)) {
        proposal.semester++;
      }
      for (const item of thesis) {
        item.semester = Math.min(lastPlanningSemester, Math.max(item.semester, proposal.semester));
      }
    }
    for (const item of thesis) {
      while (item.semester < lastPlanningSemester && blocked.has(item.semester)) item.semester++;
    }
  };
  const followers = new Set(proposal ? [proposal, ...thesis] : thesis);
  const start = scheduled.flatMap((item) =>
    followers.has(item) ? [] : [{ item, semester: item.semester }],
  );
  const followerSemesters = () => [...followers].map((item) => item.semester).join();
  let before = followerSemesters();
  placeBeforeElectives();
  // Partway through, courses can crowd the thesis into a later semester, which frees the one it
  // held. Place them again around it; the thesis only ever moves later, so this settles.
  while (answers.progress && before !== followerSemesters()) {
    before = followerSemesters();
    for (const { item, semester } of start) item.semester = semester;
    placeBeforeElectives();
  }
  place("elective");
  return all;
}

/**
 * Moves required courses for a student who is partway through: none before the current semester
 * or its own earliest one, and each after the open courses it requires. Courses left behind
 * choose first, so a full semester pushes the newer ones back. A plan with nothing left behind
 * keeps its semesters.
 */
function catchUp(
  scheduled: PlannedCourse[],
  relations: readonly PrerequisiteRelation[],
  answers: PlanningInput,
  blocked: ReadonlySet<number>,
  activities: readonly Activity[],
  earliest: ReadonlyMap<string, number>,
) {
  const from = (item: PlannedCourse) => openFrom(item.course.id, answers, earliest);
  const followers = followerIds(answers);
  const required: PlannedCourse[] = [];
  const placed: PlannedCourse[] = [];
  for (const item of scheduled) {
    if (item.kind === "required" && !followers.has(item.course.id)) required.push(item);
    else if (item.kind === "required" || item.kind === "internship") {
      item.semester = Math.max(item.semester, from(item));
      placed.push(item);
    }
  }
  if (required.every((item) => item.semester >= from(item))) return;
  required.sort((a, b) => a.semester - b.semester);
  const requiredById = new Map<string, PlannedCourse>(required.map((x) => [x.course.id, x]));
  for (const item of prerequisitesFirst(required, relations)) {
    const sources = relations.flatMap((r) => {
      const source = r.target === item.course.id ? requiredById.get(r.source) : undefined;
      if (!source) return [];
      // The official tables list some pairs in one semester, so those may stay together.
      const timing: PrerequisiteRelation["timing"] =
        r.timing === "concurrent" ||
        assignedCoreSemester(source.course) === assignedCoreSemester(item.course)
          ? "concurrent"
          : "before";
      return [{ source, timing }];
    });
    const step = semesterStep(item, answers);
    const terms: number[] = [];
    for (
      let term = firstOpenSemester(item.semester, step, from(item));
      term <= lastPlanningSemester;
      term += step
    ) {
      terms.push(term);
    }
    const inOrder = terms.filter(
      (term) =>
        !blocked.has(term) &&
        sources.every(({ source, timing }) => prerequisiteSatisfied(source.semester, term, timing)),
    );
    item.semester =
      inOrder.find(
        (term) =>
          semesterCredits(term, placed, activities) + (creditsFor(item.course) ?? 0) <=
          planningLimit,
      ) ??
      inOrder[0] ??
      terms.at(-1) ??
      lastPlanningSemester;
    placed.push(item);
  }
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
