import type {
  CurriculumCourse,
  CurriculumEdition,
  PrerequisiteTiming,
} from "@g13/domain/curricula";
import { creditsFor } from "@/courses/course-utils";
import { uncoveredPrerequisiteText } from "@/courses/prerequisite-text";
import { prerequisiteSatisfied } from "@/routes/_public/roadmap/-shared/schedule";
import { courseByIdMap } from "./courses";
import type { HistoryEntry, HistoryStatus, PraKrsDraft } from "./draft";

export type SksLimitState =
  { kind: "empty" } | { kind: "valid"; value: number } | { kind: "invalid" };

export function parseSksLimit(raw: string): SksLimitState {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: "empty" };
  if (!/^\d+$/.test(trimmed)) return { kind: "invalid" };
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1) return { kind: "invalid" };
  return { kind: "valid", value };
}

type CreditSummaryItem = {
  courseId: string;
  course: CurriculumCourse | null;
  credits: number | null;
};

export type CreditSummary = {
  knownCredits: number;
  unknownCourseIds: string[];
  missingCourseIds: string[];
  isPartial: boolean;
  items: CreditSummaryItem[];
};

/**
 * Calculates per-course SKS and the sum of known credits for the upcoming plan.
 * Courses with unknown SKS or missing catalog entries are never treated as 0; instead
 * `isPartial` is set so the UI labels `knownCredits` as a subtotal.
 */
export function calculatePlannedCredits(
  plannedCourseIds: readonly string[],
  courseById: ReadonlyMap<string, CurriculumCourse>,
): CreditSummary {
  let knownCredits = 0;
  const unknownCourseIds: string[] = [];
  const missingCourseIds: string[] = [];
  const items: CreditSummaryItem[] = [];

  for (const courseId of plannedCourseIds) {
    const course = courseById.get(courseId) ?? null;
    if (!course) {
      missingCourseIds.push(courseId);
      unknownCourseIds.push(courseId);
      items.push({ courseId, course: null, credits: null });
      continue;
    }
    const credits = creditsFor(course);
    if (credits === null) {
      unknownCourseIds.push(courseId);
      items.push({ courseId, course, credits: null });
      continue;
    }
    knownCredits += credits;
    items.push({ courseId, course, credits });
  }

  return {
    knownCredits,
    unknownCourseIds,
    missingCourseIds,
    isPartial: unknownCourseIds.length > 0,
    items,
  };
}

export type CreditLimitCheck = {
  limit: SksLimitState;
  exceedsLimit: boolean;
  incompleteCheck: boolean;
};

export function evaluateCreditLimit(summary: CreditSummary, sksLimitRaw: string): CreditLimitCheck {
  const limit = parseSksLimit(sksLimitRaw);
  if (limit.kind !== "valid") {
    return { limit, exceedsLimit: false, incompleteCheck: false };
  }
  return {
    limit,
    exceedsLimit: summary.knownCredits > limit.value,
    incompleteCheck: summary.isPartial,
  };
}

export type PrerequisiteGapStatus = "in_progress" | "not_passed" | "missing";

export type PrerequisiteWarning = {
  kind: "prerequisite";
  courseId: string;
  course: CurriculumCourse;
  prerequisiteId: string;
  prerequisite: CurriculumCourse | null;
  timing: PrerequisiteTiming;
  status: PrerequisiteGapStatus;
  alsoInUpcomingPlan: boolean;
};

type ManualRuleNotice = {
  kind: "manual_confirm";
  courseId: string;
  course: CurriculumCourse;
  rawText: string;
};

export type PrerequisiteCheckResult = {
  warnings: PrerequisiteWarning[];
  manualNotices: ManualRuleNotice[];
};

const HISTORY_TO_GAP: Record<Exclude<HistoryStatus, "passed">, PrerequisiteGapStatus> = {
  in_progress: "in_progress",
  not_passed: "not_passed",
};

// Virtual semesters let us reuse the roadmap scheduler's exact `prerequisiteSatisfied` contract:
// 0 = already passed in an earlier semester, 1 = upcoming semester draft.
const PASSED_SEMESTER = 0;
const UPCOMING_SEMESTER = 1;
const UNSATISFIED_SEMESTER = 2;

/**
 * Evaluates resolved prerequisite edges and uncovered placement prerequisite text for every
 * planned course in the edition.
 */
export function checkPrerequisites(
  edition: CurriculumEdition,
  plannedCourseIds: readonly string[],
  history: readonly HistoryEntry[],
): PrerequisiteCheckResult {
  const courseById = courseByIdMap(edition);
  const historyById = new Map(history.map((entry) => [entry.courseId, entry.status]));
  const plannedSet = new Set(plannedCourseIds);
  const warnings: PrerequisiteWarning[] = [];
  const manualNotices: ManualRuleNotice[] = [];

  for (const courseId of plannedCourseIds) {
    const course = courseById.get(courseId);
    if (!course) continue;

    const incoming = edition.relations.filter((relation) => relation.target === course.id);
    const linkedSourceIds = new Set<string>();

    for (const relation of incoming) {
      linkedSourceIds.add(relation.source);
      const historyStatus = historyById.get(relation.source);
      const alsoInUpcomingPlan = plannedSet.has(relation.source);
      const sourceSemester =
        historyStatus === "passed"
          ? PASSED_SEMESTER
          : alsoInUpcomingPlan
            ? UPCOMING_SEMESTER
            : UNSATISFIED_SEMESTER;

      if (prerequisiteSatisfied(sourceSemester, UPCOMING_SEMESTER, relation.timing)) continue;

      const status: PrerequisiteGapStatus =
        historyStatus && historyStatus !== "passed" ? HISTORY_TO_GAP[historyStatus] : "missing";

      warnings.push({
        kind: "prerequisite",
        courseId: course.id,
        course,
        prerequisiteId: relation.source,
        prerequisite: courseById.get(relation.source) ?? null,
        timing: relation.timing,
        status,
        alsoInUpcomingPlan,
      });
    }

    for (const rawText of uncoveredPrerequisiteText(
      course,
      edition.curriculum.all,
      linkedSourceIds,
    )) {
      manualNotices.push({
        kind: "manual_confirm",
        courseId: course.id,
        course,
        rawText,
      });
    }
  }

  return { warnings, manualNotices };
}

type PrintValidationIssue = "missing_academic_year" | "missing_semester" | "missing_courses";

export type PrintValidationResult = {
  ready: boolean;
  issues: PrintValidationIssue[];
};

/**
 * Print requires academic year, semester label, and at least one planned course.
 * Advisory warnings (prerequisites, SKS limit, unknown SKS) never block printing.
 */
export function validatePrintReadiness(draft: PraKrsDraft): PrintValidationResult {
  const issues: PrintValidationIssue[] = [];
  if (!draft.academicYear.trim()) issues.push("missing_academic_year");
  if (!draft.semester.trim()) issues.push("missing_semester");
  if (draft.plannedCourseIds.length < 1) issues.push("missing_courses");
  return { ready: issues.length === 0, issues };
}
