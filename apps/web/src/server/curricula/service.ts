import type { CourseId } from "@g13/domain/courses";
import type {
  AcademicRules,
  CourseTopics,
  Curriculum,
  CurriculumCourse,
  CurriculumCourseId,
  CurriculumEdition,
  CurriculumId,
  PrerequisiteTiming,
} from "@g13/domain/curricula";
import type { Actor } from "@g13/domain/users";
import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import { syllabusPoints } from "@/courses/course-utils";
import { Forbidden } from "../http-failure";
import {
  CatalogCourseUnavailable,
  CurriculumCourseNotFound,
  CurriculumEditRejected,
  PrerequisiteRejected,
} from "./errors";
import {
  curriculumCourseExists,
  deleteCurriculumCourse,
  deletePlacement,
  getAcademicRules,
  getPlacementPositions,
  insertCurriculumCourse,
  insertPlacement,
  updateCurriculumCourse,
  updatePlacement,
  getCourseCurriculaRows,
  getCurriculumCatalogData,
  getCurriculumCourseDetails,
  getCurriculumEditionData,
  getPrerequisiteGraph,
  getSyllabusRows,
  replacePrerequisites,
} from "./repository";
import { courses } from "@g13/db/schema/courses";
import { countActiveIds } from "../teaching/repository";
import { overallAverage } from "../reviews/read.service";
import type {
  CreateCurriculumCourseInput,
  CurriculumCourseInput,
  CurriculumEditionInput,
  DeletePlacementInput,
  LinkCatalogCourseInput,
  SavePlacementInput,
  SetPrerequisitesInput,
  UpdateCurriculumCourseInput,
} from "./schemas";

type Edge = {
  curriculumCourseId: CurriculumCourseId;
  prerequisiteId: CurriculumCourseId;
  timing: PrerequisiteTiming;
};

/**
 * A course that would have to be taken before itself, as the cycle through it in the order the
 * courses would be taken, starting and ending with that course; null when there is none. The
 * cycle passes through at least one `before` edge: courses linked only as corequisites can all
 * be taken in one semester.
 */
export function unsatisfiableCycle(edges: readonly Edge[]): CurriculumCourseId[] | null {
  const dependents = new Map<CurriculumCourseId, CurriculumCourseId[]>();
  for (const edge of edges) {
    dependents.set(edge.prerequisiteId, [
      ...(dependents.get(edge.prerequisiteId) ?? []),
      edge.curriculumCourseId,
    ]);
  }
  /** The courses from `from` to `to`, each a prerequisite of the next. */
  const pathBetween = (from: CurriculumCourseId, to: CurriculumCourseId) => {
    const previous = new Map<CurriculumCourseId, CurriculumCourseId | null>([[from, null]]);
    const queue = [from];
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      if (next === to) {
        const path: CurriculumCourseId[] = [];
        for (let step: CurriculumCourseId | null = next; step; step = previous.get(step) ?? null) {
          path.unshift(step);
        }
        return path;
      }
      for (const dependent of dependents.get(next) ?? []) {
        if (!previous.has(dependent)) {
          previous.set(dependent, next);
          queue.push(dependent);
        }
      }
    }
    return null;
  };
  for (const edge of edges) {
    if (edge.timing !== "before") continue;
    const path = pathBetween(edge.curriculumCourseId, edge.prerequisiteId);
    if (path) return [...path, edge.curriculumCourseId];
  }
  return null;
}

const requireCourseAccess = Effect.fn("requireCourseAccess")(function* (
  actor: Actor,
  curriculumCourseId: CurriculumCourseId,
  curriculumId?: CurriculumId,
) {
  yield* Effect.annotateCurrentSpan("curriculum.course.id", curriculumCourseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (curriculumId && !(yield* curriculumCourseExists(curriculumId, curriculumCourseId))) {
    return yield* new CurriculumCourseNotFound();
  }
});

/** Adds a course to the edition, listed last, with the placement it appears under. */
export const createCurriculumCourse = Effect.fn("createCurriculumCourse")(function* (
  actor: Actor,
  input: CreateCurriculumCourseInput,
) {
  yield* requireCourseAccess(actor, input.id);
  if ((yield* getAcademicRules(input.curriculumId)) === null) {
    return yield* new CurriculumCourseNotFound();
  }
  if (yield* curriculumCourseExists(input.curriculumId, input.id)) {
    return yield* new CurriculumEditRejected({ reason: "id-taken" });
  }
  const { curriculumId, placement, ...course } = input;
  // Another moderator can take the ID after the check above.
  if (!(yield* insertCurriculumCourse(curriculumId, course, placement))) {
    return yield* new CurriculumEditRejected({ reason: "id-taken" });
  }
  return { curriculumCourseId: input.id };
});

export const editCurriculumCourse = Effect.fn("editCurriculumCourse")(function* (
  actor: Actor,
  input: UpdateCurriculumCourseInput,
) {
  yield* requireCourseAccess(actor, input.curriculumCourseId, input.curriculumId);
  const { curriculumId, curriculumCourseId, ...details } = input;
  yield* updateCurriculumCourse(curriculumId, curriculumCourseId, details);
  return { curriculumCourseId };
});

/** Every curriculum course the edition's planning rules name. */
export function ruleCourseIds(rules: AcademicRules): Set<string> {
  const { scheduling, internship } = rules;
  return new Set([
    ...rules.excludedCoreIds,
    ...Object.values(rules.preferredElectives).flat(),
    ...(internship.kind === "credited" ? internship.options.map((option) => option.courseId) : []),
    ...scheduling.graduationIds,
    scheduling.proposalId,
    ...(scheduling.practicalWorkId ? [scheduling.practicalWorkId] : []),
    ...scheduling.beforeDoubleDegree.map((entry) => entry.courseId),
    ...scheduling.overflowCourseIds,
    ...(scheduling.communityService
      ? [scheduling.communityService.courseId, ...scheduling.communityService.companionIds]
      : []),
    ...(scheduling.takenPrerequisites === "all"
      ? []
      : scheduling.takenPrerequisites.flatMap(({ source, target }) => [source, target])),
  ]);
}

/**
 * Removes the course, its placements and every prerequisite edge it is part of. A course the
 * edition's planning rules name stays, since the roadmap planner relies on it.
 */
export const removeCurriculumCourse = Effect.fn("removeCurriculumCourse")(function* (
  actor: Actor,
  input: CurriculumCourseInput,
) {
  yield* requireCourseAccess(actor, input.curriculumCourseId, input.curriculumId);
  const rules = yield* getAcademicRules(input.curriculumId);
  if (rules === null) return yield* new CurriculumCourseNotFound();
  if (ruleCourseIds(rules).has(input.curriculumCourseId)) {
    return yield* new CurriculumEditRejected({ reason: "in-rules" });
  }
  yield* deleteCurriculumCourse(input.curriculumId, input.curriculumCourseId);
  return { curriculumCourseId: input.curriculumCourseId };
});

/** Adds a placement to the course, or replaces the one at `position`. */
export const saveCoursePlacement = Effect.fn("saveCoursePlacement")(function* (
  actor: Actor,
  input: SavePlacementInput,
) {
  yield* requireCourseAccess(actor, input.curriculumCourseId, input.curriculumId);
  if (input.position === null) {
    yield* insertPlacement(input.curriculumId, input.curriculumCourseId, input.placement);
    return { curriculumCourseId: input.curriculumCourseId };
  }
  const positions = yield* getPlacementPositions(input.curriculumId, input.curriculumCourseId);
  if (!positions.includes(input.position)) return yield* new CurriculumCourseNotFound();
  yield* updatePlacement(
    input.curriculumId,
    input.curriculumCourseId,
    input.position,
    input.placement,
  );
  return { curriculumCourseId: input.curriculumCourseId };
});

/** Removes one placement; a course keeps at least one. */
export const removeCoursePlacement = Effect.fn("removeCoursePlacement")(function* (
  actor: Actor,
  input: DeletePlacementInput,
) {
  yield* requireCourseAccess(actor, input.curriculumCourseId);
  const positions = yield* getPlacementPositions(input.curriculumId, input.curriculumCourseId);
  if (!positions.includes(input.position)) return yield* new CurriculumCourseNotFound();
  if (!(yield* deletePlacement(input.curriculumId, input.curriculumCourseId, input.position))) {
    return yield* new CurriculumEditRejected({ reason: "last-placement" });
  }
  return { curriculumCourseId: input.curriculumCourseId };
});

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
  if (!curriculumId || !editions.some((edition) => edition.id === curriculumId)) {
    return yield* new CurriculumCourseNotFound();
  }
  return {
    editions,
    curriculumId,
    courses: entries.map((entry) => ({
      ...entry,
      placements: placements
        .filter((row) => row.curriculumCourseId === entry.id)
        .map(({ position, placement }) => ({ position, ...placement })),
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
  yield* requireCourseAccess(actor, input.curriculumCourseId, input.curriculumId);
  if (input.courseId && (yield* countActiveIds(courses, [input.courseId])) === 0) {
    return yield* new CatalogCourseUnavailable();
  }
  yield* updateCurriculumCourse(input.curriculumId, input.curriculumCourseId, {
    courseId: input.courseId,
  });
  return input;
});

/** The cycle an edition's edges would have once these are the course's prerequisites of `timing`. */
function cycleAfterSaving(
  edges: readonly Edge[],
  { curriculumCourseId, timing, prerequisiteIds }: Omit<SetPrerequisitesInput, "curriculumId">,
) {
  const chosen = new Set(prerequisiteIds);
  // The new edges come first, so a cycle is reported from the course being edited.
  return unsatisfiableCycle([
    ...prerequisiteIds.map((prerequisiteId) => ({ curriculumCourseId, prerequisiteId, timing })),
    ...edges.filter(
      (edge) =>
        edge.curriculumCourseId !== curriculumCourseId ||
        (edge.timing !== timing && !chosen.has(edge.prerequisiteId)),
    ),
  ]);
}

export const setPrerequisites = Effect.fn("setPrerequisites")(function* (
  actor: Actor,
  input: SetPrerequisitesInput,
) {
  yield* requireCourseAccess(actor, input.curriculumCourseId);
  const { curriculumId, curriculumCourseId, timing } = input;
  const { ids, edges } = yield* getPrerequisiteGraph(curriculumId);
  if (!ids.has(curriculumCourseId)) return yield* new CurriculumCourseNotFound();
  const prerequisiteIds = [...new Set(input.prerequisiteIds)];
  if (prerequisiteIds.some((id) => !ids.has(id))) {
    return yield* new PrerequisiteRejected({ reason: "unknown" });
  }
  if (prerequisiteIds.includes(curriculumCourseId)) {
    return yield* new PrerequisiteRejected({ reason: "self" });
  }
  const change = { curriculumCourseId, timing, prerequisiteIds };
  const cycle = cycleAfterSaving(edges, change);
  if (cycle) return yield* new PrerequisiteRejected({ reason: "cycle", cycle });
  if (!(yield* replacePrerequisites(curriculumId, curriculumCourseId, timing, prerequisiteIds))) {
    // Another moderator's save closed the cycle after the check above; read it back to name it.
    const latest = yield* getPrerequisiteGraph(curriculumId);
    const closed = cycleAfterSaving(latest.edges, change);
    return yield* new PrerequisiteRejected({
      reason: "cycle",
      ...(closed ? { cycle: closed } : null),
    });
  }
  return change;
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
    if (semesterLabel && !existing.semesters.includes(semesterLabel)) {
      existing.semesters.push(semesterLabel);
    }
    entries.set(key, existing);
  }
  return [...entries.values()];
});

/** The elective groups of an edition with how many courses each holds, by name. */
function groupsFor(electives: readonly CurriculumCourse[]): Curriculum["groups"] {
  const groups = new Map<
    string,
    { ids: Set<string>; kind: Curriculum["groups"][number]["kind"] }
  >();
  for (const course of electives) {
    for (const placement of course.placements) {
      if (placement.section === "core") continue;
      const group = groups.get(placement.group) ?? { ids: new Set(), kind: placement.groupKind };
      group.ids.add(course.id);
      groups.set(placement.group, group);
    }
  }
  return [...groups]
    .map(([name, { ids, kind }]) => ({ name, count: ids.size, kind }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

type CatalogData = Effect.Success<typeof getCurriculumCatalogData>;

/** Builds each edition from its rows: courses in listing order, prerequisites in printed order. */
function composeCurriculumCatalog({
  editions,
  entries,
  placements,
  prerequisites,
}: CatalogData): CurriculumEdition[] {
  return editions.map(({ academicRules, ...edition }) => {
    const all: CurriculumCourse[] = entries
      .filter((entry) => entry.curriculumId === edition.id)
      .map(({ course }) => ({
        ...course,
        placements: placements
          .filter((row) => row.curriculumId === edition.id && row.curriculumCourseId === course.id)
          .map((row) => row.placement),
      }));
    const order = new Map(all.map((course, index) => [course.id, index]));
    const electives = all.filter((course) =>
      course.placements.some((placement) => placement.section !== "core"),
    );
    return {
      curriculum: {
        ...edition,
        all,
        core: all.filter((course) =>
          course.placements.some((placement) => placement.section === "core"),
        ),
        electives,
        groups: groupsFor(electives),
      },
      rules: academicRules,
      // Stable: within a course, edges keep their stored position.
      relations: prerequisites
        .filter((edge) => edge.curriculumId === edition.id)
        .map(({ source, target, timing }) => ({ source, target, timing }))
        .sort((a, b) => (order.get(a.target) ?? 0) - (order.get(b.target) ?? 0)),
    };
  });
}

/** Every edition, oldest first, for the public map and roadmap. */
export const getCurriculumCatalog = Effect.map(getCurriculumCatalogData, composeCurriculumCatalog);

/** What every course with a syllabus teaches, topic by topic, oldest edition first. */
export const getSyllabusTopics = Effect.map(getSyllabusRows, (rows): CourseTopics[] =>
  rows.flatMap(({ syllabus, ...course }) =>
    syllabus
      ? [
          {
            ...course,
            topics: [
              ...new Set(
                [syllabus, ...(syllabus.alternatives ?? [])].flatMap((version) =>
                  syllabusPoints(version.syllabus),
                ),
              ),
            ],
          },
        ]
      : [],
  ),
);

export const getCourseDetails = Effect.fn("getCourseDetails")(function* (
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
) {
  const { courseId, syllabus, lecturers } = yield* getCurriculumCourseDetails(
    curriculumId,
    curriculumCourseId,
  );
  return {
    courseId,
    syllabus,
    lecturers: lecturers.map((lecturer) => ({
      id: lecturer.id,
      name: lecturer.name,
      reviewCount: Number(lecturer.reviewCount),
      overallAverage: overallAverage(lecturer),
    })),
  };
});
