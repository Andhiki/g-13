import type { CourseId } from "@g13/domain/courses";
import type { LecturerId } from "@g13/domain/lecturers";
import type { Actor } from "@g13/domain/users";
import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import type { Database } from "../database";
import { Forbidden } from "../http-failure";
import { TeachingRecordUnavailable } from "./errors";
import {
  countActiveIds,
  getCourseLecturers,
  getLecturerCourses,
  replaceTeachingLinks,
} from "./repository";
import type { ActiveEntityTable } from "./repository";
import type { SetCourseLecturersInput, SetLecturerCoursesInput } from "./schemas";

export const inspectCourseLecturers = Effect.fn("inspectCourseLecturers")(function* (
  actor: Actor,
  courseId: CourseId,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* getCourseLecturers(courseId);
});

export const inspectLecturerCourses = Effect.fn("inspectLecturerCourses")(function* (
  actor: Actor,
  lecturerId: LecturerId,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* getLecturerCourses(lecturerId);
});

const validateAndReplace = Effect.fn("validateAndReplace")(function* <
  AnchorId extends string,
  TargetId extends string,
>(
  actor: Actor,
  spanKey: string,
  anchorTable: ActiveEntityTable<AnchorId>,
  anchorId: AnchorId,
  targetTable: ActiveEntityTable<TargetId>,
  rawTargetIds: readonly TargetId[],
  write: (targetIds: readonly TargetId[]) => Effect.Effect<void, never, Database>,
) {
  yield* Effect.annotateCurrentSpan(spanKey, anchorId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const targetIds = [...new Set(rawTargetIds)];
  if (
    (yield* countActiveIds(anchorTable, [anchorId])) !== 1 ||
    (yield* countActiveIds(targetTable, targetIds)) !== targetIds.length
  ) {
    return yield* new TeachingRecordUnavailable();
  }
  yield* write(targetIds);
  return targetIds;
});

export const setCourseLecturers = Effect.fn("setCourseLecturers")(function* (
  actor: Actor,
  input: SetCourseLecturersInput,
) {
  const lecturerIds = yield* validateAndReplace(
    actor,
    "course.id",
    courses,
    input.courseId,
    lecturers,
    input.lecturerIds,
    (ids) => replaceTeachingLinks("course", input.courseId, ids),
  );
  return { courseId: input.courseId, lecturerIds };
});

export const setLecturerCourses = Effect.fn("setLecturerCourses")(function* (
  actor: Actor,
  input: SetLecturerCoursesInput,
) {
  const courseIds = yield* validateAndReplace(
    actor,
    "lecturer.id",
    lecturers,
    input.lecturerId,
    courses,
    input.courseIds,
    (ids) => replaceTeachingLinks("lecturer", input.lecturerId, ids),
  );
  return { lecturerId: input.lecturerId, courseIds };
});
