import type {
  CourseCategory,
  CurriculumCourse,
  CurriculumEdition,
  PlacementSection,
  PrerequisiteRelation,
  PrerequisiteTiming,
} from "@g13/domain/curricula";
import type { Language } from "@g13/i18n";
import { courseTitle } from "@g13/i18n";
import { uncoveredPrerequisiteText } from "@/courses/prerequisite-text";
import { includesEveryWord } from "@/text-match";

const comparisonStatuses = ["added", "removed", "changed", "unchanged"] as const;
export type ComparisonStatus = (typeof comparisonStatuses)[number];

export const comparisonFilters = [
  "all",
  "changed",
  "added",
  "removed",
  "unchanged",
  "ambiguous",
  "unlinked",
] as const;
export type ComparisonFilter = (typeof comparisonFilters)[number];

export const changeFields = [
  "code",
  "title",
  "credits",
  "semester",
  "category",
  "prerequisites",
] as const;
export type ChangeField = (typeof changeFields)[number];

export type MatchMethod = "explicit" | "course_id" | "code";

export type AmbiguousReason =
  | "shared_course_id"
  | "shared_code"
  | "shared_title"
  | "conflicting_course_id"
  | "duplicate_explicit";

/** Optional documented 1-to-1 equivalence between two curriculum course IDs. */
type CourseEquivalence = {
  fromId: string;
  toId: string;
  note?: string;
};

type CourseCandidate = {
  id: string;
  code: string;
  title: string;
  englishTitle: string;
};

export type MatchIssue = {
  reason: AmbiguousReason;
  candidates: CourseCandidate[];
};

export type PrerequisiteSnapshot = {
  id: string;
  code: string;
  title: string;
  englishTitle: string;
  timing: PrerequisiteTiming;
};

type PrerequisiteTimingChange = {
  previous: PrerequisiteSnapshot;
  next: PrerequisiteSnapshot;
};

export type PrerequisiteDiff = {
  added: PrerequisiteSnapshot[];
  removed: PrerequisiteSnapshot[];
  timingChanged: PrerequisiteTimingChange[];
  rawAdded: string[];
  rawRemoved: string[];
};

type FieldDiff<T> = {
  before: T;
  after: T;
};

type CourseCategorySnapshot = {
  labels: CourseCategory[];
  sections: PlacementSection[];
};

type CourseDiff = {
  code: FieldDiff<string> | null;
  title: FieldDiff<string> | null;
  englishTitle: FieldDiff<string> | null;
  credits: FieldDiff<number[]> | null;
  semester: FieldDiff<string[]> | null;
  category: FieldDiff<CourseCategorySnapshot> | null;
  prerequisites: PrerequisiteDiff | null;
};

type EditionSummary = {
  id: string;
  edition: string;
  totalCourses: number;
  requiredCredits: number;
  totalCredits: number;
  sourceTitle: string;
  sourceUrl: string | null;
};

type ComparisonEntryBase = {
  key: string;
  /** True when the course has no catalog link (`courseId` is null or omitted). */
  isUnlinked: boolean;
  /** Non-null when an automatic match was refused because it would be ambiguous or conflicting. */
  matchIssue: MatchIssue | null;
};

export type MatchedComparisonEntry = ComparisonEntryBase & {
  status: "changed" | "unchanged";
  matchMethod: MatchMethod;
  equivalenceNote: string | null;
  previous: CurriculumCourse;
  next: CurriculumCourse;
  changedFields: ChangeField[];
  diff: CourseDiff;
};

type AddedComparisonEntry = ComparisonEntryBase & {
  status: "added";
  previous: null;
  next: CurriculumCourse;
  matchMethod: null;
  equivalenceNote: null;
  changedFields: [];
  diff: null;
};

type RemovedComparisonEntry = ComparisonEntryBase & {
  status: "removed";
  previous: CurriculumCourse;
  next: null;
  matchMethod: null;
  equivalenceNote: null;
  changedFields: [];
  diff: null;
};

export type ComparisonEntry =
  MatchedComparisonEntry | AddedComparisonEntry | RemovedComparisonEntry;

type ComparisonCounts = {
  all: number;
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
  ambiguous: number;
  unlinked: number;
};

export type CurriculumComparison = {
  previousEdition: EditionSummary;
  nextEdition: EditionSummary;
  entries: ComparisonEntry[];
  added: AddedComparisonEntry[];
  removed: RemovedComparisonEntry[];
  changed: MatchedComparisonEntry[];
  unchanged: MatchedComparisonEntry[];
  counts: ComparisonCounts;
};

export type CompareOptions = {
  explicitEquivalences?: readonly CourseEquivalence[];
};

export type ComparisonFilterOptions = {
  filter: ComparisonFilter;
  field: ChangeField | "all";
  query: string;
  language: Language;
};

type MatchedPair = {
  previous: CurriculumCourse;
  next: CurriculumCourse;
  matchMethod: MatchMethod;
  equivalenceNote: string | null;
  canonicalKey: string;
};

type GroupedByKey = Map<string, CurriculumCourse[]>;

function toCandidate(course: CurriculumCourse): CourseCandidate {
  return {
    id: course.id,
    code: course.code,
    title: course.title,
    englishTitle: course.englishTitle,
  };
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function normalizeTitle(title: string): string {
  return title
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/\s+/g, " ")
    .trim();
}

function normalizeNote(note: string): string {
  return note.toLowerCase().replaceAll(/\s+/g, " ").trim();
}

function isUnlinkedCourse(course: CurriculumCourse): boolean {
  return !course.courseId?.trim();
}

function pushToGroup(map: GroupedByKey, key: string, course: CurriculumCourse): void {
  const existing = map.get(key);
  if (existing) existing.push(course);
  else map.set(key, [course]);
}

function addIssue(
  issues: Map<string, MatchIssue>,
  courseId: string,
  reason: AmbiguousReason,
  candidates: readonly CurriculumCourse[],
): void {
  if (issues.has(courseId) || candidates.length === 0) return;
  issues.set(courseId, {
    reason,
    candidates: candidates.map(toCandidate),
  });
}

function matchExplicitEquivalences(
  previousCourses: readonly CurriculumCourse[],
  nextCourses: readonly CurriculumCourse[],
  equivalences: readonly CourseEquivalence[],
  matchedPrev: Set<string>,
  matchedNext: Set<string>,
  issuesPrev: Map<string, MatchIssue>,
  issuesNext: Map<string, MatchIssue>,
): MatchedPair[] {
  if (!equivalences.length) return [];
  const prevById = new Map<string, CurriculumCourse>(
    previousCourses.map((course) => [course.id, course]),
  );
  const nextById = new Map<string, CurriculumCourse>(
    nextCourses.map((course) => [course.id, course]),
  );
  const valid = equivalences.filter(
    (entry) => prevById.has(entry.fromId) && nextById.has(entry.toId),
  );
  const fromCount = new Map<string, number>();
  const toCount = new Map<string, number>();
  for (const entry of valid) {
    fromCount.set(entry.fromId, (fromCount.get(entry.fromId) ?? 0) + 1);
    toCount.set(entry.toId, (toCount.get(entry.toId) ?? 0) + 1);
  }

  const pairs: MatchedPair[] = [];
  for (const entry of valid) {
    const previous = prevById.get(entry.fromId);
    const next = nextById.get(entry.toId);
    if (!previous || !next) continue;
    const isDuplicate =
      (fromCount.get(entry.fromId) ?? 0) > 1 || (toCount.get(entry.toId) ?? 0) > 1;
    if (isDuplicate) {
      addIssue(issuesPrev, previous.id, "duplicate_explicit", [next]);
      addIssue(issuesNext, next.id, "duplicate_explicit", [previous]);
      continue;
    }
    matchedPrev.add(previous.id);
    matchedNext.add(next.id);
    pairs.push({
      previous,
      next,
      matchMethod: "explicit",
      equivalenceNote: entry.note?.trim() || null,
      canonicalKey: `explicit:${previous.id}->${next.id}`,
    });
  }
  return pairs;
}

function matchBySharedKey(
  previousCourses: readonly CurriculumCourse[],
  nextCourses: readonly CurriculumCourse[],
  getKey: (course: CurriculumCourse) => string | null,
  method: "course_id" | "code",
  ambiguousReason: "shared_course_id" | "shared_code",
  matchedPrev: Set<string>,
  matchedNext: Set<string>,
  issuesPrev: Map<string, MatchIssue>,
  issuesNext: Map<string, MatchIssue>,
): MatchedPair[] {
  const prevByKey: GroupedByKey = new Map();
  const nextByKey: GroupedByKey = new Map();
  for (const course of previousCourses) {
    if (matchedPrev.has(course.id)) continue;
    const key = getKey(course);
    if (key) pushToGroup(prevByKey, key, course);
  }
  for (const course of nextCourses) {
    if (matchedNext.has(course.id)) continue;
    const key = getKey(course);
    if (key) pushToGroup(nextByKey, key, course);
  }

  const pairs: MatchedPair[] = [];
  for (const [key, prevGroup] of prevByKey) {
    const nextGroup = nextByKey.get(key);
    if (!nextGroup) continue;
    if (prevGroup.length !== 1 || nextGroup.length !== 1) {
      for (const course of prevGroup) addIssue(issuesPrev, course.id, ambiguousReason, nextGroup);
      for (const course of nextGroup) addIssue(issuesNext, course.id, ambiguousReason, prevGroup);
      continue;
    }
    const previous = prevGroup[0];
    const next = nextGroup[0];
    if (!previous || !next) continue;
    if (
      method === "code" &&
      previous.courseId?.trim() &&
      next.courseId?.trim() &&
      previous.courseId.trim() !== next.courseId.trim()
    ) {
      addIssue(issuesPrev, previous.id, "conflicting_course_id", [next]);
      addIssue(issuesNext, next.id, "conflicting_course_id", [previous]);
      continue;
    }
    matchedPrev.add(previous.id);
    matchedNext.add(next.id);
    pairs.push({
      previous,
      next,
      matchMethod: method,
      equivalenceNote: null,
      canonicalKey: `${method}:${key}`,
    });
  }
  return pairs;
}

function mergeCandidates(
  target: Map<string, CurriculumCourse[]>,
  sourceId: string,
  candidates: readonly CurriculumCourse[],
): void {
  const existing = target.get(sourceId) ?? [];
  const seen = new Set(existing.map((item) => item.id));
  for (const candidate of candidates) {
    if (!seen.has(candidate.id)) {
      existing.push(candidate);
      seen.add(candidate.id);
    }
  }
  target.set(sourceId, existing);
}

function flagSharedTitleCandidates(
  unmatchedPrev: readonly CurriculumCourse[],
  unmatchedNext: readonly CurriculumCourse[],
  issuesPrev: Map<string, MatchIssue>,
  issuesNext: Map<string, MatchIssue>,
): void {
  const prevByTitle: GroupedByKey = new Map();
  const nextByTitle: GroupedByKey = new Map();
  const indexTitles = (map: GroupedByKey, courses: readonly CurriculumCourse[]) => {
    for (const course of courses) {
      const keys = new Set(
        [normalizeTitle(course.title), normalizeTitle(course.englishTitle)].filter(Boolean),
      );
      for (const key of keys) pushToGroup(map, key, course);
    }
  };
  indexTitles(prevByTitle, unmatchedPrev);
  indexTitles(nextByTitle, unmatchedNext);

  const prevCandidates = new Map<string, CurriculumCourse[]>();
  const nextCandidates = new Map<string, CurriculumCourse[]>();
  for (const [titleKey, prevGroup] of prevByTitle) {
    const nextGroup = nextByTitle.get(titleKey);
    if (!nextGroup) continue;
    for (const course of prevGroup) mergeCandidates(prevCandidates, course.id, nextGroup);
    for (const course of nextGroup) mergeCandidates(nextCandidates, course.id, prevGroup);
  }
  for (const [id, candidates] of prevCandidates) {
    addIssue(issuesPrev, id, "shared_title", candidates);
  }
  for (const [id, candidates] of nextCandidates) {
    addIssue(issuesNext, id, "shared_title", candidates);
  }
}

function compareSemesterLabels(left: string, right: string): number {
  const leftNum = /^\d+$/.test(left) ? Number(left) : Number.POSITIVE_INFINITY;
  const rightNum = /^\d+$/.test(right) ? Number(right) : Number.POSITIVE_INFINITY;
  if (leftNum !== rightNum) return leftNum - rightNum;
  return left.localeCompare(right, "id");
}

function sortedCredits(course: CurriculumCourse): number[] {
  return [
    ...new Set(
      course.placements
        .map((placement) => placement.credits)
        .filter((value): value is number => value !== null),
    ),
  ].sort((left, right) => left - right);
}

function sortedSemesterLabels(course: CurriculumCourse): string[] {
  return [
    ...new Set(
      course.placements.map((placement) => placement.semesterLabel.trim()).filter(Boolean),
    ),
  ].sort(compareSemesterLabels);
}

function categorySnapshot(course: CurriculumCourse): CourseCategorySnapshot {
  return {
    labels: [...new Set(course.placements.map((placement) => placement.label))].sort((a, b) =>
      a.localeCompare(b, "id"),
    ),
    sections: [...new Set(course.placements.map((placement) => placement.section))].sort((a, b) =>
      a.localeCompare(b, "en"),
    ),
  };
}

function sameArray<T>(left: readonly T[], right: readonly T[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function indexPrerequisites(
  relations: readonly PrerequisiteRelation[],
): Map<string, PrerequisiteRelation[]> {
  const map = new Map<string, PrerequisiteRelation[]>();
  for (const relation of relations) {
    const existing = map.get(relation.target);
    if (existing) existing.push(relation);
    else map.set(relation.target, [relation]);
  }
  return map;
}

function comparePrerequisites(
  previousCourse: CurriculumCourse,
  nextCourse: CurriculumCourse,
  previous: CurriculumEdition,
  next: CurriculumEdition,
  prevEdges: readonly PrerequisiteRelation[],
  nextEdges: readonly PrerequisiteRelation[],
  prevById: ReadonlyMap<string, CurriculumCourse>,
  nextById: ReadonlyMap<string, CurriculumCourse>,
  prevIdentity: ReadonlyMap<string, string>,
  nextIdentity: ReadonlyMap<string, string>,
): PrerequisiteDiff | null {
  const snapshotFor = (
    editionId: string,
    relations: readonly PrerequisiteRelation[],
    coursesById: ReadonlyMap<string, CurriculumCourse>,
    identities: ReadonlyMap<string, string>,
  ) => {
    const byIdentity = new Map<string, PrerequisiteSnapshot>();
    const ids = new Set<string>();
    for (const relation of relations) {
      ids.add(relation.source);
      const source = coursesById.get(relation.source);
      const identity = identities.get(relation.source) ?? `only:${editionId}:${relation.source}`;
      byIdentity.set(identity, {
        id: relation.source,
        code: source?.code ?? relation.source,
        title: source?.title ?? relation.source,
        englishTitle: source?.englishTitle ?? "",
        timing: relation.timing,
      });
    }
    return { byIdentity, ids };
  };

  const prevSnap = snapshotFor(previous.curriculum.id, prevEdges, prevById, prevIdentity);
  const nextSnap = snapshotFor(next.curriculum.id, nextEdges, nextById, nextIdentity);

  const removed: PrerequisiteSnapshot[] = [];
  const added: PrerequisiteSnapshot[] = [];
  const timingChanged: PrerequisiteTimingChange[] = [];

  for (const [identity, prevItem] of prevSnap.byIdentity) {
    const nextItem = nextSnap.byIdentity.get(identity);
    if (!nextItem) removed.push(prevItem);
    else if (prevItem.timing !== nextItem.timing) {
      timingChanged.push({ previous: prevItem, next: nextItem });
    }
  }
  for (const [identity, nextItem] of nextSnap.byIdentity) {
    if (!prevSnap.byIdentity.has(identity)) added.push(nextItem);
  }

  const prevRawList = uncoveredPrerequisiteText(
    previousCourse,
    previous.curriculum.all,
    prevSnap.ids,
  );
  const nextRawList = uncoveredPrerequisiteText(nextCourse, next.curriculum.all, nextSnap.ids);
  const prevRawKeys = new Set(prevRawList.map(normalizeNote));
  const nextRawKeys = new Set(nextRawList.map(normalizeNote));
  const rawRemoved = prevRawList.filter((item) => !nextRawKeys.has(normalizeNote(item)));
  const rawAdded = nextRawList.filter((item) => !prevRawKeys.has(normalizeNote(item)));

  if (
    !added.length &&
    !removed.length &&
    !timingChanged.length &&
    !rawAdded.length &&
    !rawRemoved.length
  ) {
    return null;
  }
  return { added, removed, timingChanged, rawAdded, rawRemoved };
}

function editionSummary(edition: CurriculumEdition): EditionSummary {
  return {
    id: edition.curriculum.id,
    edition: edition.curriculum.edition,
    totalCourses: edition.curriculum.all.length,
    requiredCredits: edition.curriculum.requiredCredits,
    totalCredits: edition.curriculum.totalCredits,
    sourceTitle: edition.curriculum.sourceTitle,
    sourceUrl: edition.curriculum.sourceUrl,
  };
}

function sortKey(entry: ComparisonEntry): string {
  const course = entry.next ?? entry.previous;
  return `${course.code}\0${course.title}\0${course.id}`;
}

function compareEntries(left: ComparisonEntry, right: ComparisonEntry): number {
  const leftSem = Math.min(
    99,
    ...(left.next ?? left.previous).placements.map((placement) => placement.semester ?? 99),
  );
  const rightSem = Math.min(
    99,
    ...(right.next ?? right.previous).placements.map((placement) => placement.semester ?? 99),
  );
  if (leftSem !== rightSem) return leftSem - rightSem;
  return sortKey(left).localeCompare(sortKey(right), "id");
}

function buildMatchedEntry(
  pair: MatchedPair,
  previous: CurriculumEdition,
  next: CurriculumEdition,
  prevPrereqs: ReadonlyMap<string, PrerequisiteRelation[]>,
  nextPrereqs: ReadonlyMap<string, PrerequisiteRelation[]>,
  prevById: ReadonlyMap<string, CurriculumCourse>,
  nextById: ReadonlyMap<string, CurriculumCourse>,
  prevIdentity: ReadonlyMap<string, string>,
  nextIdentity: ReadonlyMap<string, string>,
): MatchedComparisonEntry {
  const prevCode = pair.previous.code.trim();
  const nextCode = pair.next.code.trim();
  const prevTitle = pair.previous.title.trim();
  const nextTitle = pair.next.title.trim();
  const prevEnglish = pair.previous.englishTitle.trim();
  const nextEnglish = pair.next.englishTitle.trim();
  const prevCredits = sortedCredits(pair.previous);
  const nextCredits = sortedCredits(pair.next);
  const prevSemesters = sortedSemesterLabels(pair.previous);
  const nextSemesters = sortedSemesterLabels(pair.next);
  const prevCategory = categorySnapshot(pair.previous);
  const nextCategory = categorySnapshot(pair.next);

  const codeDiff = prevCode !== nextCode ? { before: prevCode, after: nextCode } : null;
  const titleDiff = prevTitle !== nextTitle ? { before: prevTitle, after: nextTitle } : null;
  const englishTitleDiff =
    prevEnglish !== nextEnglish ? { before: prevEnglish, after: nextEnglish } : null;
  const creditsDiff = !sameArray(prevCredits, nextCredits)
    ? { before: prevCredits, after: nextCredits }
    : null;
  const semesterDiff = !sameArray(prevSemesters, nextSemesters)
    ? { before: prevSemesters, after: nextSemesters }
    : null;
  const categoryDiff =
    !sameArray(prevCategory.labels, nextCategory.labels) ||
    !sameArray(prevCategory.sections, nextCategory.sections)
      ? { before: prevCategory, after: nextCategory }
      : null;
  const prerequisitesDiff = comparePrerequisites(
    pair.previous,
    pair.next,
    previous,
    next,
    prevPrereqs.get(pair.previous.id) ?? [],
    nextPrereqs.get(pair.next.id) ?? [],
    prevById,
    nextById,
    prevIdentity,
    nextIdentity,
  );

  const changedFields: ChangeField[] = [];
  if (codeDiff) changedFields.push("code");
  if (titleDiff || englishTitleDiff) changedFields.push("title");
  if (creditsDiff) changedFields.push("credits");
  if (semesterDiff) changedFields.push("semester");
  if (categoryDiff) changedFields.push("category");
  if (prerequisitesDiff) changedFields.push("prerequisites");

  return {
    key: `match:${pair.previous.id}:${pair.next.id}`,
    status: changedFields.length > 0 ? "changed" : "unchanged",
    isUnlinked: isUnlinkedCourse(pair.previous) || isUnlinkedCourse(pair.next),
    matchIssue: null,
    matchMethod: pair.matchMethod,
    equivalenceNote: pair.equivalenceNote,
    previous: pair.previous,
    next: pair.next,
    changedFields,
    diff: {
      code: codeDiff,
      title: titleDiff,
      englishTitle: englishTitleDiff,
      credits: creditsDiff,
      semester: semesterDiff,
      category: categoryDiff,
      prerequisites: prerequisitesDiff,
    },
  };
}

/**
 * Compares two loaded curriculum editions purely, without mutating either input.
 * Matching is strictly conservative and 1-to-1: optional explicit equivalences,
 * then unique shared catalog `courseId`, then unique exact `code` (rejecting
 * conflicting `courseId`s). Ambiguous or title-only overlaps are flagged rather
 * than silently treated as equivalent.
 */
export function compareCurriculumEditions(
  previous: CurriculumEdition,
  next: CurriculumEdition,
  options: CompareOptions = {},
): CurriculumComparison {
  const matchedPrev = new Set<string>();
  const matchedNext = new Set<string>();
  const issuesPrev = new Map<string, MatchIssue>();
  const issuesNext = new Map<string, MatchIssue>();

  const pairs = [
    ...matchExplicitEquivalences(
      previous.curriculum.all,
      next.curriculum.all,
      options.explicitEquivalences ?? [],
      matchedPrev,
      matchedNext,
      issuesPrev,
      issuesNext,
    ),
    ...matchBySharedKey(
      previous.curriculum.all,
      next.curriculum.all,
      (course) => course.courseId?.trim() || null,
      "course_id",
      "shared_course_id",
      matchedPrev,
      matchedNext,
      issuesPrev,
      issuesNext,
    ),
    ...matchBySharedKey(
      previous.curriculum.all,
      next.curriculum.all,
      (course) => normalizeCode(course.code) || null,
      "code",
      "shared_code",
      matchedPrev,
      matchedNext,
      issuesPrev,
      issuesNext,
    ),
  ];

  const unmatchedPrev = previous.curriculum.all.filter((course) => !matchedPrev.has(course.id));
  const unmatchedNext = next.curriculum.all.filter((course) => !matchedNext.has(course.id));
  flagSharedTitleCandidates(unmatchedPrev, unmatchedNext, issuesPrev, issuesNext);

  const prevIdentity = new Map<string, string>();
  const nextIdentity = new Map<string, string>();
  for (const pair of pairs) {
    prevIdentity.set(pair.previous.id, pair.canonicalKey);
    nextIdentity.set(pair.next.id, pair.canonicalKey);
  }

  const prevById = new Map(previous.curriculum.all.map((course) => [course.id, course]));
  const nextById = new Map(next.curriculum.all.map((course) => [course.id, course]));
  const prevPrereqs = indexPrerequisites(previous.relations);
  const nextPrereqs = indexPrerequisites(next.relations);

  const matched = pairs
    .map((pair) =>
      buildMatchedEntry(
        pair,
        previous,
        next,
        prevPrereqs,
        nextPrereqs,
        prevById,
        nextById,
        prevIdentity,
        nextIdentity,
      ),
    )
    .sort(compareEntries);
  const changed = matched.filter((entry) => entry.status === "changed");
  const unchanged = matched.filter((entry) => entry.status === "unchanged");

  const added: AddedComparisonEntry[] = unmatchedNext
    .map((course): AddedComparisonEntry => ({
      key: `added:${course.id}`,
      status: "added",
      isUnlinked: isUnlinkedCourse(course),
      matchIssue: issuesNext.get(course.id) ?? null,
      previous: null,
      next: course,
      matchMethod: null,
      equivalenceNote: null,
      changedFields: [],
      diff: null,
    }))
    .sort(compareEntries);

  const removed: RemovedComparisonEntry[] = unmatchedPrev
    .map((course): RemovedComparisonEntry => ({
      key: `removed:${course.id}`,
      status: "removed",
      isUnlinked: isUnlinkedCourse(course),
      matchIssue: issuesPrev.get(course.id) ?? null,
      previous: course,
      next: null,
      matchMethod: null,
      equivalenceNote: null,
      changedFields: [],
      diff: null,
    }))
    .sort(compareEntries);

  const entries: ComparisonEntry[] = [...changed, ...added, ...removed, ...unchanged];
  const counts: ComparisonCounts = {
    all: entries.length,
    added: added.length,
    removed: removed.length,
    changed: changed.length,
    unchanged: unchanged.length,
    ambiguous: [...added, ...removed].filter((entry) => entry.matchIssue !== null).length,
    unlinked: [...added, ...removed].filter((entry) => entry.isUnlinked).length,
  };

  return {
    previousEdition: editionSummary(previous),
    nextEdition: editionSummary(next),
    entries,
    added,
    removed,
    changed,
    unchanged,
    counts,
  };
}

function entrySearchText(entry: ComparisonEntry, language: Language): string {
  const parts: string[] = [];
  for (const course of [entry.previous, entry.next]) {
    if (!course) continue;
    parts.push(course.code, course.title, course.englishTitle, courseTitle(course, language));
    for (const placement of course.placements) parts.push(placement.label, placement.group);
  }
  if (entry.matchIssue) {
    for (const candidate of entry.matchIssue.candidates) {
      parts.push(candidate.code, candidate.title, candidate.englishTitle);
    }
  }
  return parts.join(" ");
}

/** Filters comparison entries by status/flag, optional changed field, and search query. */
export function filterComparisonEntries(
  entries: readonly ComparisonEntry[],
  { filter, field, query, language }: ComparisonFilterOptions,
): ComparisonEntry[] {
  const locale = language === "id" ? "id-ID" : "en";
  return entries.filter((entry) => {
    if (filter === "ambiguous" && entry.matchIssue === null) return false;
    if (
      filter === "unlinked" &&
      !(entry.isUnlinked && (entry.status === "added" || entry.status === "removed"))
    ) {
      return false;
    }
    if (
      filter !== "all" &&
      filter !== "ambiguous" &&
      filter !== "unlinked" &&
      entry.status !== filter
    ) {
      return false;
    }
    if (field !== "all" && (entry.status !== "changed" || !entry.changedFields.includes(field))) {
      return false;
    }
    if (query.trim() && !includesEveryWord(entrySearchText(entry, language), query, locale)) {
      return false;
    }
    return true;
  });
}

/** Picks the two curriculum editions to compare (oldest and newest when IDs are omitted). */
export function selectComparisonPair(catalog: readonly CurriculumEdition[]): {
  previous: CurriculumEdition;
  next: CurriculumEdition;
} | null {
  if (catalog.length < 2) return null;
  const previous = catalog.find((item) => item.curriculum.id === "2021") ?? catalog[0];
  const next = catalog.find((item) => item.curriculum.id === "2026") ?? catalog.at(-1);
  if (!previous || !next || previous.curriculum.id === next.curriculum.id) return null;
  return { previous, next };
}
