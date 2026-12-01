import type { Course, Curriculum } from "./contracts/model";
import { indexCourseTitles, resolvePrerequisites } from "./relations";

export type UnlockState = "passed" | "available" | "blocked";

/** Whether a course can be taken, given the courses a student has passed. */
export type UnlockStatus = {
  state: UnlockState;
  /** Prerequisites that must be passed first, or same-semester ones that are themselves blocked. */
  missing: string[];
  /** Same-semester (starred) prerequisites not passed yet; they can be taken together. */
  takeWith: string[];
  /** A credit requirement such as "60 SKS", with the credits passed so far. */
  credits: { required: number; passed: number } | null;
  /** Requirement text the app can't check, shown for the student to verify. */
  notes: string[];
};

/** Reads a credit requirement such as "60 SKS" or "sks >= 60"; anything else is null. */
export function parseCreditRequirement(text: string): number | null {
  const match = /^\s*(?:(\d+)\s*sks|sks\s*>=?\s*(\d+))\s*$/i.exec(text);
  return match ? Number(match[1] ?? match[2]) : null;
}

/** The credits a course counts for: its first placement that states them. */
export function courseCredits(course: Course): number {
  return course.placements.find((placement) => placement.credits !== null)?.credits ?? 0;
}

/** Sums the credits of the passed courses that exist in this curriculum. */
export function passedCredits(data: Curriculum, passed: ReadonlySet<string>): number {
  return data.all.reduce(
    (sum, course) => (passed.has(course.id) ? sum + courseCredits(course) : sum),
    0,
  );
}

/**
 * Works out, for every course, whether it is passed, available or blocked.
 * A `before` prerequisite must be passed; a `concurrent` one may be taken in the
 * same semester unless it is blocked itself. Credit requirements block until met.
 * Other prerequisite text is returned as notes and never blocks.
 */
export function computeUnlockStatus(
  data: Curriculum,
  starredConcurrent: boolean,
  passed: ReadonlySet<string>,
): Map<string, UnlockStatus> {
  const titles = indexCourseTitles(data.all);
  const credits = passedCredits(data, passed);
  const base = new Map<string, UnlockStatus & { concurrent: string[] }>();

  for (const course of data.all) {
    const { relations, unresolved } = resolvePrerequisites(course, titles, starredConcurrent);
    let required: number | null = null;
    const notes: string[] = [];
    for (const text of unresolved) {
      const value = parseCreditRequirement(text);
      if (value === null) notes.push(text);
      else required = Math.max(required ?? 0, value);
    }
    const missing = relations
      .filter((relation) => relation.timing === "before" && !passed.has(relation.source))
      .map((relation) => relation.source);
    const concurrent = relations
      .filter((relation) => relation.timing === "concurrent" && !passed.has(relation.source))
      .map((relation) => relation.source);
    const creditsShort = required !== null && credits < required;
    base.set(course.id, {
      state: passed.has(course.id)
        ? "passed"
        : missing.length || creditsShort
          ? "blocked"
          : "available",
      missing,
      takeWith: [],
      credits: required === null ? null : { required, passed: credits },
      notes,
      concurrent,
    });
  }

  // A same-semester prerequisite only helps if it can be taken now too.
  const resolving = new Set<string>();
  const blocked = (id: string): boolean => {
    const status = base.get(id);
    if (!status || status.state === "passed") return false;
    if (status.state === "blocked") return true;
    if (resolving.has(id)) return false;
    resolving.add(id);
    const result = status.concurrent.some(blocked);
    resolving.delete(id);
    return result;
  };

  const result = new Map<string, UnlockStatus>();
  for (const [id, { concurrent, ...status }] of base) {
    if (status.state === "passed") {
      result.set(id, status);
      continue;
    }
    const blockedWith = concurrent.filter(blocked);
    const missing = [...status.missing, ...blockedWith];
    result.set(id, {
      ...status,
      state: status.state === "blocked" || blockedWith.length ? "blocked" : "available",
      missing,
      takeWith: concurrent.filter((source) => !blockedWith.includes(source)),
    });
  }
  return result;
}

/** Reads stored passed-course IDs, keeping only well-formed IDs that exist in this curriculum. */
export function parsePassedCourses(raw: string | null, data: Curriculum): Set<string> {
  let value: unknown;
  try {
    value = JSON.parse(raw ?? "[]");
  } catch {
    return new Set();
  }
  if (!Array.isArray(value)) return new Set();
  const known = new Set(data.all.map((course) => course.id));
  return new Set(value.filter((id): id is string => typeof id === "string" && known.has(id)));
}
