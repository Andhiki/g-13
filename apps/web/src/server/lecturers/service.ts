import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import type { createDatabase } from "@g13/db/client";
import { lecturers } from "@g13/db/schema/lecturers";
import { LECTURER_ADMIN_ERRORS, type LecturerAdminResult } from "./errors";
import type {
  CreateLecturerInput,
  LecturerLifecycleInput,
  LecturerStatus,
  UpdateLecturerInput,
} from "./schemas";
import {
  createLecturerRecord,
  setLecturerDeletedState,
  updateLecturerRecord,
  adminLecturerSearchColumns,
  countAdminLecturers,
  getLecturerDetailData,
  getLecturerDirectoryData,
  selectAdminLecturerRows,
} from "./repository";
import {
  loadAdminList,
  softDeleteCondition,
  softDeleteStatuses,
  type AdminListData,
} from "../admin/list";
import { equalWeightAverage } from "../reviews/read.service";

type Database = ReturnType<typeof createDatabase>;
type Actor = { id: string; role?: string | null };
type LecturerListData = AdminListData<
  LecturerStatus,
  Awaited<ReturnType<typeof selectAdminLecturerRows>>[number]
>;
type DirectoryData = Awaited<ReturnType<typeof getLecturerDirectoryData>>;
type DetailData = NonNullable<Awaited<ReturnType<typeof getLecturerDetailData>>>;

export function composeLecturerDirectory(data: DirectoryData) {
  const coursesByLecturer = new Map<string, DirectoryData["courseAggregates"]>();
  for (const course of data.courseAggregates) {
    const lecturerCourses = coursesByLecturer.get(course.lecturerId) ?? [];
    lecturerCourses.push(course);
    coursesByLecturer.set(course.lecturerId, lecturerCourses);
  }

  return {
    courses: data.courses,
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
  const { lecturer, courses } = data;
  return {
    lecturer: {
      ...lecturer,
      overallAverage: equalWeightAverage(
        lecturer.clarityAverage,
        lecturer.supportAverage,
        lecturer.organizationAverage,
      ),
      courses,
    },
  };
}

export async function getLecturerDirectory(db: Database) {
  return composeLecturerDirectory(await getLecturerDirectoryData(db));
}

export async function getLecturerDetail(db: Database, lecturerId: string) {
  const data = await getLecturerDetailData(db, lecturerId);
  return data ? composeLecturerDetail(data) : null;
}

export async function inspectLecturers(
  db: Database,
  actor: Actor,
  offset = 0,
  status: LecturerStatus = "active",
  query = "",
): Promise<LecturerAdminResult<LecturerListData>> {
  // Runs the Effect list loader until this feature moves to Effect.
  const data = await Effect.runPromise(
    loadAdminList(
      {
        canView: canModerate,
        statuses: softDeleteStatuses,
        statusCondition: softDeleteCondition(lecturers.deletedAt),
        searchColumns: adminLecturerSearchColumns,
        rows: (where, page) => Effect.promise(() => selectAdminLecturerRows(db, where, page)),
        count: (counts, where) => Effect.promise(() => countAdminLecturers(db, counts, where)),
      },
      actor,
      { offset, status, query },
    ),
  );
  return data ? { data, error: null } : { data: null, error: LECTURER_ADMIN_ERRORS.FORBIDDEN };
}

export async function createLecturer(
  db: Database,
  actor: Actor,
  input: CreateLecturerInput,
): Promise<LecturerAdminResult<{ id: string }>> {
  if (!canModerate(actor.role)) return { data: null, error: LECTURER_ADMIN_ERRORS.FORBIDDEN };
  const created = await createLecturerRecord(db, input);
  return { data: { id: created.id }, error: null };
}

export async function updateLecturer(
  db: Database,
  actor: Actor,
  input: UpdateLecturerInput,
): Promise<LecturerAdminResult<{ lecturerId: string }>> {
  if (!canModerate(actor.role)) return { data: null, error: LECTURER_ADMIN_ERRORS.FORBIDDEN };
  if (!(await updateLecturerRecord(db, input))) {
    return { data: null, error: LECTURER_ADMIN_ERRORS.LECTURER_ACTION_UNAVAILABLE };
  }
  return { data: { lecturerId: input.lecturerId }, error: null };
}

export async function changeLecturerLifecycle(
  db: Database,
  actor: Actor,
  input: LecturerLifecycleInput,
): Promise<LecturerAdminResult<LecturerLifecycleInput>> {
  if (!canModerate(actor.role)) return { data: null, error: LECTURER_ADMIN_ERRORS.FORBIDDEN };
  if (!(await setLecturerDeletedState(db, input))) {
    return { data: null, error: LECTURER_ADMIN_ERRORS.LECTURER_ACTION_UNAVAILABLE };
  }
  return { data: input, error: null };
}
