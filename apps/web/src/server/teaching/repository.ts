import { and, asc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import type { Course, CourseId } from "@g13/domain/courses";
import type { Lecturer, LecturerId } from "@g13/domain/lecturers";
import { Database, listTable, listValues } from "../database";

export function getCourseLecturers(courseId: CourseId) {
  return Database.query(async (db): Promise<Pick<Lecturer, "id" | "name">[]> =>
    db
      .select({ id: lecturers.id, name: lecturers.name })
      .from(lecturerCourses)
      .innerJoin(lecturers, eq(lecturers.id, lecturerCourses.lecturerId))
      .where(and(eq(lecturerCourses.courseId, courseId), isNull(lecturers.deletedAt)))
      .orderBy(asc(lecturers.name), asc(lecturers.id)),
  );
}

export function getLecturerCourses(lecturerId: LecturerId) {
  return Database.query(async (db): Promise<Pick<Course, "id" | "code" | "nameId">[]> =>
    db
      .select({ id: courses.id, code: courses.code, nameId: courses.nameId })
      .from(lecturerCourses)
      .innerJoin(courses, eq(courses.id, lecturerCourses.courseId))
      .where(and(eq(lecturerCourses.lecturerId, lecturerId), isNull(courses.deletedAt)))
      .orderBy(asc(courses.code), asc(courses.id)),
  );
}

export function countActiveLecturers(ids: readonly LecturerId[]) {
  return Database.query(async (db) =>
    ids.length === 0
      ? 0
      : (
          await db
            .select({ id: lecturers.id })
            .from(lecturers)
            .where(and(inArray(lecturers.id, listValues(ids)), isNull(lecturers.deletedAt)))
        ).length,
  );
}

export function countActiveCourses(ids: readonly CourseId[]) {
  return Database.query(async (db) =>
    ids.length === 0
      ? 0
      : (
          await db
            .select({ id: courses.id })
            .from(courses)
            .where(and(inArray(courses.id, listValues(ids)), isNull(courses.deletedAt)))
        ).length,
  );
}

/**
 * Makes `lecturerIds` the course's active lecturers in one D1 batch. Links to deleted
 * lecturers are left alone, so restoring a lecturer brings their courses back.
 */
export function replaceCourseLecturers(courseId: CourseId, lecturerIds: readonly LecturerId[]) {
  return Database.query(async (db) => {
    const removeDropped = db
      .delete(lecturerCourses)
      .where(
        and(
          eq(lecturerCourses.courseId, courseId),
          notInArray(lecturerCourses.lecturerId, listValues(lecturerIds)),
          inArray(
            lecturerCourses.lecturerId,
            db.select({ id: lecturers.id }).from(lecturers).where(isNull(lecturers.deletedAt)),
          ),
        ),
      );
    if (lecturerIds.length === 0) {
      await removeDropped;
      return;
    }
    await db.batch([
      removeDropped,
      db
        .insert(lecturerCourses)
        .select(sql`select value, ${courseId} from ${listTable(lecturerIds)} where true`)
        .onConflictDoNothing(),
    ]);
  });
}

/** `replaceCourseLecturers` from the lecturer's side; links to deleted courses are kept. */
export function replaceLecturerCourses(lecturerId: LecturerId, courseIds: readonly CourseId[]) {
  return Database.query(async (db) => {
    const removeDropped = db
      .delete(lecturerCourses)
      .where(
        and(
          eq(lecturerCourses.lecturerId, lecturerId),
          notInArray(lecturerCourses.courseId, listValues(courseIds)),
          inArray(
            lecturerCourses.courseId,
            db.select({ id: courses.id }).from(courses).where(isNull(courses.deletedAt)),
          ),
        ),
      );
    if (courseIds.length === 0) {
      await removeDropped;
      return;
    }
    await db.batch([
      removeDropped,
      db
        .insert(lecturerCourses)
        .select(sql`select ${lecturerId}, value from ${listTable(courseIds)} where true`)
        .onConflictDoNothing(),
    ]);
  });
}
