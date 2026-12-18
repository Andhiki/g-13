import { adminSearchColumns } from "../admin/search";
import { courseSearchFields } from "./schemas";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import type { CourseLifecycleInput, CreateCourseInput, UpdateCourseInput } from "./schemas";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { CourseId } from "@g13/domain/courses";
import type { Course } from "@g13/domain/courses";

export const adminCourseSearchColumns = adminSearchColumns(courseSearchFields, {
  code: courses.code,
  nameId: courses.nameId,
  nameEn: courses.nameEn,
  id: courses.id,
});

export function selectAdminCourseRows(
  db: DrizzleDatabase,
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
  return db
    .select({
      id: courses.id,
      code: courses.code,
      nameId: courses.nameId,
      nameEn: courses.nameEn,
      deletedAt: courses.deletedAt,
      reviewCount: sql<number>`count(${reviews.id})`,
    })
    .from(courses)
    .leftJoin(reviews, eq(reviews.courseId, courses.id))
    .where(where)
    .groupBy(courses.id)
    .orderBy(asc(courses.code), asc(courses.id))
    .limit(page.limit)
    .offset(page.offset);
}

export function hasAdminCourseRows(db: DrizzleDatabase, where: SQL | undefined) {
  return db.select({ present: courses.id }).from(courses).where(where).limit(1);
}

export function courseCodeExists(code: string) {
  return Database.query(async (db) => {
    const [existing] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.id, CourseId.make(code)))
      .limit(1);
    return existing !== undefined;
  });
}

export function createCourseRecord(input: CreateCourseInput) {
  return Database.query(async (db) => {
    const [created] = await db
      .insert(courses)
      .values({
        id: CourseId.make(input.code),
        code: input.code,
        nameId: input.nameId,
        nameEn: input.nameEn,
      })
      .returning({
        id: courses.id,
        code: courses.code,
        nameId: courses.nameId,
        nameEn: courses.nameEn,
        deletedAt: courses.deletedAt,
      });
    return created;
  });
}

export function updateCourseRecord(input: UpdateCourseInput) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(courses)
      .set({
        nameId: input.nameId,
        nameEn: input.nameEn,
      })
      .where(and(eq(courses.id, input.courseId), isNull(courses.deletedAt)))
      .returning({ id: courses.id });
    return updated !== undefined;
  });
}

export function setCourseDeletedState(input: CourseLifecycleInput, now: number) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(courses)
      .set({ deletedAt: input.action === "delete" ? new Date(now) : null })
      .where(
        and(
          eq(courses.id, input.courseId),
          input.action === "delete" ? isNull(courses.deletedAt) : isNotNull(courses.deletedAt),
        ),
      )
      .returning({ id: courses.id });
    return updated !== undefined;
  });
}

/** Every active catalog course, for the dashboard's relation fields. */
export const getCourseOptions = Database.query(
  async (db): Promise<Pick<Course, "id" | "code" | "nameId">[]> =>
    db
      .select({ id: courses.id, code: courses.code, nameId: courses.nameId })
      .from(courses)
      .where(isNull(courses.deletedAt))
      .orderBy(asc(courses.code), asc(courses.id)),
);
