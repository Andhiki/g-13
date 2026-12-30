import type { CurriculumCourse } from "@g13/domain/curricula";
import type { PlannedCourse } from "./planner";

const tableSize = 40;
export const minimumTargets = 4;
export const penaltySeconds = 3;

/** Some codes are missing or unfinished in the source, such as `MII21-38..` and `UNKU26000X`. */
const hasFullCode = (course: CurriculumCourse) => /\d$/.test(course.code);

/** The courses to find, which need a full code to search for. */
export const drillTargets = (courses: readonly PlannedCourse[]): CurriculumCourse[] =>
  courses.flatMap(({ course }) => (hasFullCode(course) ? [course] : []));

/** Mulberry32: the same seed gives the same numbers from 0 up to 1. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** The targets among other courses of the same edition, in random order. */
export function drillRows(
  targets: readonly CurriculumCourse[],
  edition: readonly CurriculumCourse[],
  seed: number,
): CurriculumCourse[] {
  const random = seededRandom(seed);
  const wanted = new Set(targets.map((course) => course.id));
  const others = edition.filter((course) => hasFullCode(course) && !wanted.has(course.id));
  return shuffled(
    [...targets, ...shuffled(others, random).slice(0, tableSize - targets.length)],
    random,
  );
}

export const drillTime = (ms: number, wrong: number) => ms + wrong * penaltySeconds * 1000;
