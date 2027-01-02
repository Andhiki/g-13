import { buildRoadmap } from "./planner";
import type { PlannedCourse, Roadmap } from "./planner";
import type { PlanningInput } from "./planning-input";
import { replacementOptions } from "./options";
import { prerequisiteSatisfied } from "./schedule";

/** Prerequisites the plan does not place before the courses that need them. */
function brokenPrerequisites({ courses, relations }: Roadmap) {
  const byId = new Map(courses.map((item) => [item.course.id, item]));
  return new Set(
    relations.flatMap(({ source, target, timing }) => {
      const before = byId.get(source);
      const after = byId.get(target);
      if (!after || after.passed) return [];
      const inOrder = before && prerequisiteSatisfied(before.semester, after.semester, timing);
      return inOrder ? [] : [`${source}>${target}`];
    }),
  );
}

/**
 * The swaps after the student replaces a planned elective. The planner ignores a swap to a course
 * it recommends anyway, which can happen once the student sets their semester. Replacing that
 * course would make the old swap put it back, so swaps to the replaced course are dropped.
 */
export function replaceElective(
  ganti: Record<string, string> | undefined,
  replaced: PlannedCourse,
  id: string,
) {
  const others = Object.entries(ganti ?? {}).filter(([, to]) => to !== replaced.course.id);
  return { ...Object.fromEntries(others), [replaced.originalId]: id };
}

/**
 * Courses the swap dialog offers in place of a planned elective. Partway through a degree few
 * semesters are left, so a swap that would put a course before its prerequisite is not offered.
 */
export function offeredReplacements(input: PlanningInput, plan: Roadmap, replaced: PlannedCourse) {
  const options = replacementOptions(input.edition, plan, replaced.course.id);
  if (!input.progress) return options;
  const known = brokenPrerequisites(plan);
  // A course without prerequisites cannot come before one, so only the others need a trial plan.
  const dependent = new Set<string>(plan.relations.map((relation) => relation.target));
  return options.filter((course) => {
    if (!dependent.has(course.id)) return true;
    const electiveReplacements = replaceElective(input.electiveReplacements, replaced, course.id);
    const trial = brokenPrerequisites(buildRoadmap({ ...input, electiveReplacements }));
    return [...trial].every((pair) => known.has(pair));
  });
}
