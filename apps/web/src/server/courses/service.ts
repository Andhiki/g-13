import type { Actor } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import { canModerate } from "@g13/auth";
import { courses } from "@g13/db/schema/courses";
import { loadAdminList, softDeleteCondition, softDeleteStatuses } from "../admin/list";
import { Forbidden } from "../http-failure";
import { CourseActionUnavailable, CourseCodeTaken } from "./errors";
import {
  adminCourseSearchColumns,
  hasAdminCourseRows,
  courseCodeExists,
  createCourseRecord,
  getCourseOptions,
  selectAdminCourseRows,
  setCourseDeletedState,
  updateCourseRecord,
} from "./repository";
import type {
  CourseLifecycleInput,
  CourseStatus,
  CreateCourseInput,
  UpdateCourseInput,
} from "./schemas";

export const inspectCourses = Effect.fn("inspectCourses")(function* (
  actor: Actor,
  offset: number = 0,
  status: CourseStatus = "active",
  query: string = "",
) {
  const data = yield* loadAdminList(
    {
      canView: canModerate,
      statuses: softDeleteStatuses,
      statusCondition: softDeleteCondition(courses.deletedAt),
      searchColumns: adminCourseSearchColumns,
      rows: selectAdminCourseRows,
      hasRows: hasAdminCourseRows,
    },
    actor,
    { offset, status, query },
  );
  if (!data) return yield* new Forbidden();
  return data;
});

export const createCourse = Effect.fn("createCourse")(function* (
  actor: Actor,
  input: CreateCourseInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (yield* courseCodeExists(input.code)) return yield* new CourseCodeTaken();
  const created = yield* createCourseRecord(input);
  return { id: created.id };
});

export const updateCourse = Effect.fn("updateCourse")(function* (
  actor: Actor,
  input: UpdateCourseInput,
) {
  yield* Effect.annotateCurrentSpan("course.id", input.courseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* updateCourseRecord(input))) return yield* new CourseActionUnavailable();
  return { courseId: input.courseId };
});

export const changeCourseLifecycle = Effect.fn("changeCourseLifecycle")(function* (
  actor: Actor,
  input: CourseLifecycleInput,
) {
  yield* Effect.annotateCurrentSpan("course.id", input.courseId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* setCourseDeletedState(input, yield* Clock.currentTimeMillis))) {
    return yield* new CourseActionUnavailable();
  }
  return input;
});

export const listCourseOptions = Effect.fn("listCourseOptions")(function* (actor: Actor) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* getCourseOptions;
});
