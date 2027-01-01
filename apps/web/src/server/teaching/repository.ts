import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import type { Effect } from "effect";
import { courses } from "@g13/db/schema/courses";
import { lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import type { Course, CourseId } from "@g13/domain/courses";
import type { Lecturer, LecturerId } from "@g13/domain/lecturers";
import { Database, listTable, listValues } from "../database";

export type ActiveEntityTable<Id extends string> = SQLiteTable & {
  id: AnySQLiteColumn<{ data: Id }>;
  deletedAt: AnySQLiteColumn;
};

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

export function countActiveIds<Id extends string>(
  table: ActiveEntityTable<Id>,
  ids: readonly Id[],
) {
  return Database.query(async (db) => {
    const rows = await db
      .select({ id: table.id })
      .from(table)
      .where(and(inArray(table.id, listValues(ids)), isNull(table.deletedAt)));
    return rows.length;
  });
}

/**
 * Adds and removes teaching links of one course or one lecturer in one D1 batch, leaving its
 * other links alone so two moderators can edit them at once.
 * Links to soft-deleted rows on the other side are kept so restoring brings them back.
 */
export function changeTeachingLinks(
  by: "course",
  courseId: CourseId,
  add: readonly LecturerId[],
  remove: readonly LecturerId[],
): Effect.Effect<void, never, Database>;
export function changeTeachingLinks(
  by: "lecturer",
  lecturerId: LecturerId,
  add: readonly CourseId[],
  remove: readonly CourseId[],
): Effect.Effect<void, never, Database>;
export function changeTeachingLinks(
  by: "course" | "lecturer",
  anchorId: string,
  add: readonly string[],
  remove: readonly string[],
) {
  const [anchorCol, targetCol, targetTable, selectRow]: readonly [
    AnySQLiteColumn,
    AnySQLiteColumn,
    SQLiteTable & { id: AnySQLiteColumn; deletedAt: AnySQLiteColumn },
    ReturnType<typeof sql>,
  ] =
    by === "course"
      ? [
          lecturerCourses.courseId,
          lecturerCourses.lecturerId,
          lecturers,
          sql`select value, ${anchorId} from ${listTable(add)} where true`,
        ]
      : [
          lecturerCourses.lecturerId,
          lecturerCourses.courseId,
          courses,
          sql`select ${anchorId}, value from ${listTable(add)} where true`,
        ];

  return Database.query(async (db) => {
    const unlink = db
      .delete(lecturerCourses)
      .where(
        and(
          eq(anchorCol, anchorId),
          inArray(targetCol, listValues(remove)),
          inArray(
            targetCol,
            db
              .select({ id: targetTable.id })
              .from(targetTable)
              .where(isNull(targetTable.deletedAt)),
          ),
        ),
      );
    await db.batch([unlink, db.insert(lecturerCourses).select(selectRow).onConflictDoNothing()]);
  });
}
