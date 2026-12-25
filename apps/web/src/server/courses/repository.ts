import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { CourseId } from "@g13/domain/courses";
import type { Course } from "@g13/domain/courses";
import { adminSearchColumns } from "../admin/search";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { courseSearchFields } from "./schemas";
import type { CreateCourseInput, UpdateCourseInput } from "./schemas";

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

/** Returns null when the code is taken; the insert decides, so two moderators cannot both add it. */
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
      .onConflictDoNothing()
      .returning({
        id: courses.id,
        code: courses.code,
        nameId: courses.nameId,
        nameEn: courses.nameEn,
        deletedAt: courses.deletedAt,
      });
    return created ?? null;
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

/** Every active catalog course, for the dashboard's relation fields. */
export const getCourseOptions = Database.query(
  async (db): Promise<Pick<Course, "id" | "code" | "nameId">[]> =>
    db
      .select({ id: courses.id, code: courses.code, nameId: courses.nameId })
      .from(courses)
      .where(isNull(courses.deletedAt))
      .orderBy(asc(courses.code), asc(courses.id)),
);
