import type { LecturerId } from "@g13/domain/lecturers";
import type { Actor } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import { canModerate } from "@g13/auth";
import { lecturers } from "@g13/db/schema/lecturers";
import { Forbidden } from "../http-failure";
import { LecturerActionUnavailable } from "./errors";
import type {
  CreateLecturerInput,
  LecturerLifecycleInput,
  LecturerStatus,
  UpdateLecturerInput,
} from "./schemas";
import {
  createLecturerRecord,
  updateLecturerRecord,
  adminLecturerSearchColumns,
  getLecturerDetailData,
  getLecturerOptions,
  getLecturerDirectoryData,
  selectAdminLecturerRows,
} from "./repository";
import {
  hasTableRows,
  loadAdminList,
  setSoftDeletedState,
  softDeleteCondition,
  softDeleteStatuses,
} from "../admin/list";
import { equalWeightAverage } from "../reviews/read.service";

type DirectoryData = Effect.Success<typeof getLecturerDirectoryData>;
type DetailData = NonNullable<Effect.Success<ReturnType<typeof getLecturerDetailData>>>;

function composeLecturerDirectory(data: DirectoryData) {
  const coursesByLecturer = new Map<LecturerId, DirectoryData["courseAggregates"]>();
  for (const course of data.courseAggregates) {
    const lecturerCourses = coursesByLecturer.get(course.lecturerId) ?? [];
    lecturerCourses.push(course);
    coursesByLecturer.set(course.lecturerId, lecturerCourses);
  }

  return {
    lecturers: data.lecturers.map((lecturer) => ({
      id: lecturer.id,
      name: lecturer.name,
      reviewCount: Number(lecturer.reviewCount),
      overallAverage: equalWeightAverage(
        lecturer.clarityAverage,
        lecturer.supportAverage,
        lecturer.organizationAverage,
      ),
      courses: (coursesByLecturer.get(lecturer.id) ?? []).map((course) => ({
        courseId: course.courseId,
        code: course.code,
        nameId: course.nameId,
        nameEn: course.nameEn,
        overallAverage: equalWeightAverage(
          course.clarityAverage,
          course.supportAverage,
          course.organizationAverage,
        ),
      })),
    })),
  };
}

function composeLecturerDetail(data: DetailData) {
  const { lecturer, courses, taughtCourses } = data;
  return {
    lecturer: {
      ...lecturer,
      overallAverage: equalWeightAverage(
        lecturer.clarityAverage,
        lecturer.supportAverage,
        lecturer.organizationAverage,
      ),
      courses,
      taughtCourses,
    },
  };
}

export const getLecturerDirectory = Effect.map(getLecturerDirectoryData, composeLecturerDirectory);

export const getLecturerDetail = Effect.fn("getLecturerDetail")(function* (lecturerId: LecturerId) {
  const data = yield* getLecturerDetailData(lecturerId);
  return data ? composeLecturerDetail(data) : null;
});

export const inspectLecturers = Effect.fn("inspectLecturers")(function* (
  actor: Actor,
  offset: number = 0,
  status: LecturerStatus = "active",
  query: string = "",
) {
  return yield* loadAdminList(
    {
      canView: canModerate,
      statuses: softDeleteStatuses,
      statusCondition: softDeleteCondition(lecturers.deletedAt),
      searchColumns: adminLecturerSearchColumns,
      rows: selectAdminLecturerRows,
      hasRows: hasTableRows(lecturers),
    },
    actor,
    { offset, status, query },
  );
});

export const createLecturer = Effect.fn("createLecturer")(function* (
  actor: Actor,
  input: CreateLecturerInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const created = yield* createLecturerRecord(input);
  return { id: created.id };
});

export const updateLecturer = Effect.fn("updateLecturer")(function* (
  actor: Actor,
  input: UpdateLecturerInput,
) {
  yield* Effect.annotateCurrentSpan("lecturer.id", input.lecturerId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* updateLecturerRecord(input))) return yield* new LecturerActionUnavailable();
  return { lecturerId: input.lecturerId };
});

export const changeLecturerLifecycle = Effect.fn("changeLecturerLifecycle")(function* (
  actor: Actor,
  input: LecturerLifecycleInput,
) {
  yield* Effect.annotateCurrentSpan("lecturer.id", input.lecturerId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (
    !(yield* setSoftDeletedState(
      lecturers,
      input.lecturerId,
      input.action,
      yield* Clock.currentTimeMillis,
    ))
  ) {
    return yield* new LecturerActionUnavailable();
  }
  return input;
});

export const listLecturerOptions = Effect.fn("listLecturerOptions")(function* (actor: Actor) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* getLecturerOptions;
});
