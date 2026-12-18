import type { CourseId } from "@g13/domain/courses";
import type { LecturerId } from "@g13/domain/lecturers";
import type { Actor } from "@g13/domain/users";
import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import { Forbidden } from "../http-failure";
import { TeachingRecordUnavailable } from "./errors";
import {
  countActiveCourses,
  countActiveLecturers,
  getCourseLecturers,
  getLecturerCourses,
  replaceCourseLecturers,
  replaceLecturerCourses,
} from "./repository";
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

export const setCourseLecturers = Effect.fn("setCourseLecturers")(function* (
  actor: Actor,
  input: SetCourseLecturersInput,
) {
  yield* Effect.annotateCurrentSpan("course.id", input.courseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const lecturerIds = [...new Set(input.lecturerIds)];
  if (
    (yield* countActiveCourses([input.courseId])) !== 1 ||
    (yield* countActiveLecturers(lecturerIds)) !== lecturerIds.length
  ) {
    return yield* new TeachingRecordUnavailable();
  }
  yield* replaceCourseLecturers(input.courseId, lecturerIds);
  return { courseId: input.courseId, lecturerIds };
});

export const setLecturerCourses = Effect.fn("setLecturerCourses")(function* (
  actor: Actor,
  input: SetLecturerCoursesInput,
) {
  yield* Effect.annotateCurrentSpan("lecturer.id", input.lecturerId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const courseIds = [...new Set(input.courseIds)];
  if (
    (yield* countActiveLecturers([input.lecturerId])) !== 1 ||
    (yield* countActiveCourses(courseIds)) !== courseIds.length
  ) {
    return yield* new TeachingRecordUnavailable();
  }
  yield* replaceLecturerCourses(input.lecturerId, courseIds);
  return { lecturerId: input.lecturerId, courseIds };
});
