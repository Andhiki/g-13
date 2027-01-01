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
  changeTeachingLinks,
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

const validateAndChange = Effect.fn("validateAndChange")(function* <
  AnchorId extends string,
  TargetId extends string,
>(
  actor: Actor,
  spanKey: string,
  anchorTable: ActiveEntityTable<AnchorId>,
  anchorId: AnchorId,
  targetTable: ActiveEntityTable<TargetId>,
  rawAdd: readonly TargetId[],
  write: (add: readonly TargetId[]) => Effect.Effect<void, never, Database>,
) {
  yield* Effect.annotateCurrentSpan(spanKey, anchorId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const add = [...new Set(rawAdd)];
  if (
    (yield* countActiveIds(anchorTable, [anchorId])) !== 1 ||
    (yield* countActiveIds(targetTable, add)) !== add.length
  ) {
    return yield* new TeachingRecordUnavailable();
  }
  yield* write(add);
});

export const setCourseLecturers = Effect.fn("setCourseLecturers")(function* (
  actor: Actor,
  input: SetCourseLecturersInput,
) {
  yield* validateAndChange(
    actor,
    "course.id",
    courses,
    input.courseId,
    lecturers,
    input.add,
    (add) => changeTeachingLinks("course", input.courseId, add, input.remove),
  );
});

export const setLecturerCourses = Effect.fn("setLecturerCourses")(function* (
  actor: Actor,
  input: SetLecturerCoursesInput,
) {
  yield* validateAndChange(
    actor,
    "lecturer.id",
    lecturers,
    input.lecturerId,
    courses,
    input.add,
    (add) => changeTeachingLinks("lecturer", input.lecturerId, add, input.remove),
  );
});
