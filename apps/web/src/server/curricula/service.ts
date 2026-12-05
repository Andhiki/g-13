import type { CourseId } from "@g13/domain/courses";
import type { CurriculumCourseId, CurriculumId, PrerequisiteTiming } from "@g13/domain/curricula";
import type { Actor } from "@g13/domain/users";
import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import { Forbidden } from "../http-failure";
import { CatalogCourseUnavailable, CurriculumCourseNotFound, PrerequisiteRejected } from "./errors";
import {
  activeCatalogCourseExists,
  curriculumCourseExists,
  getCourseCurriculaRows,
  getCurriculumEditionData,
  getPrerequisiteGraph,
  replacePrerequisites,
  setCatalogCourseLink,
} from "./repository";
import type {
  CurriculumEditionInput,
  LinkCatalogCourseInput,
  SetPrerequisitesInput,
} from "./schemas";

type Edge = {
  curriculumCourseId: CurriculumCourseId;
  prerequisiteId: CurriculumCourseId;
  timing: PrerequisiteTiming;
};

/**
 * True when some course would have to be taken before itself: a cycle through at least
 * one `before` edge. Cycles of only `concurrent` edges can all be taken in one semester.
 */
export function hasUnsatisfiableCycle(edges: readonly Edge[]): boolean {
  const dependents = new Map<CurriculumCourseId, CurriculumCourseId[]>();
  for (const edge of edges)
    dependents.set(edge.prerequisiteId, [
      ...(dependents.get(edge.prerequisiteId) ?? []),
      edge.curriculumCourseId,
    ]);
  const reaches = (from: CurriculumCourseId, to: CurriculumCourseId) => {
    const seen = new Set([from]);
    const queue = [from];
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      if (next === to) return true;
      for (const dependent of dependents.get(next) ?? [])
        if (!seen.has(dependent)) {
          seen.add(dependent);
          queue.push(dependent);
        }
    }
    return false;
  };
  return edges.some(
    (edge) => edge.timing === "before" && reaches(edge.curriculumCourseId, edge.prerequisiteId),
  );
}

/** One edition's courses with their placements, catalog link and prerequisites. */
export const inspectCurriculum = Effect.fn("inspectCurriculum")(function* (
  actor: Actor,
  input: CurriculumEditionInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const { editions, entries, placements, prerequisites } = yield* getCurriculumEditionData(
    input.curriculumId,
  );
  const curriculumId = input.curriculumId ?? editions.at(-1)?.id;
  if (!curriculumId || !editions.some((edition) => edition.id === curriculumId))
    return yield* new CurriculumCourseNotFound();
  return {
    editions,
    curriculumId,
    courses: entries.map((entry) => ({
      ...entry,
      placements: placements.filter((placement) => placement.curriculumCourseId === entry.id),
      prerequisites: prerequisites
        .filter((edge) => edge.curriculumCourseId === entry.id)
        .map(({ prerequisiteId, timing }) => ({ id: prerequisiteId, timing })),
    })),
  };
});

export const linkCatalogCourse = Effect.fn("linkCatalogCourse")(function* (
  actor: Actor,
  input: LinkCatalogCourseInput,
) {
  yield* Effect.annotateCurrentSpan("curriculum.course.id", input.curriculumCourseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* curriculumCourseExists(input.curriculumId, input.curriculumCourseId)))
    return yield* new CurriculumCourseNotFound();
  if (input.courseId && !(yield* activeCatalogCourseExists(input.courseId)))
    return yield* new CatalogCourseUnavailable();
  yield* setCatalogCourseLink(input.curriculumId, input.curriculumCourseId, input.courseId);
  return input;
});

export const setPrerequisites = Effect.fn("setPrerequisites")(function* (
  actor: Actor,
  input: SetPrerequisitesInput,
) {
  yield* Effect.annotateCurrentSpan("curriculum.course.id", input.curriculumCourseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const { ids, edges } = yield* getPrerequisiteGraph(input.curriculumId);
  if (!ids.has(input.curriculumCourseId)) return yield* new CurriculumCourseNotFound();
  const prerequisiteIds = [...new Set(input.prerequisiteIds)];
  if (prerequisiteIds.some((id) => !ids.has(id)))
    return yield* new PrerequisiteRejected({ reason: "unknown" });
  if (prerequisiteIds.includes(input.curriculumCourseId))
    return yield* new PrerequisiteRejected({ reason: "self" });
  const chosen = new Set(prerequisiteIds);
  const next = [
    ...edges.filter(
      (edge) =>
        edge.curriculumCourseId !== input.curriculumCourseId ||
        (edge.timing !== input.timing && !chosen.has(edge.prerequisiteId)),
    ),
    ...prerequisiteIds.map((prerequisiteId) => ({
      curriculumCourseId: input.curriculumCourseId,
      prerequisiteId,
      timing: input.timing,
    })),
  ];
  if (hasUnsatisfiableCycle(next)) return yield* new PrerequisiteRejected({ reason: "cycle" });
  yield* replacePrerequisites(
    input.curriculumId,
    input.curriculumCourseId,
    input.timing,
    prerequisiteIds,
  );
  return { curriculumCourseId: input.curriculumCourseId, timing: input.timing, prerequisiteIds };
});

/** The editions that list a catalog course, with the semesters each places it in. */
export const inspectCourseCurricula = Effect.fn("inspectCourseCurricula")(function* (
  actor: Actor,
  courseId: CourseId,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const rows = yield* getCourseCurriculaRows(courseId);
  const entries = new Map<
    string,
    {
      curriculumId: CurriculumId;
      edition: string;
      id: CurriculumCourseId;
      code: string;
      title: string;
      semesters: string[];
    }
  >();
  for (const { semesterLabel, ...entry } of rows) {
    const key = `${entry.curriculumId}/${entry.id}`;
    const existing = entries.get(key) ?? { ...entry, semesters: [] };
    if (semesterLabel && !existing.semesters.includes(semesterLabel))
      existing.semesters.push(semesterLabel);
    entries.set(key, existing);
  }
  return [...entries.values()];
});
