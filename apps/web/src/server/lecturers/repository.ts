import { adminSearchColumns } from "../admin/search";
import { lecturerSearchFields } from "./schemas";
import { and, asc, eq, isNotNull, isNull, like, sql, type SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { allocateCatalogId } from "../admin/slug";
import { Database, type DrizzleDatabase } from "../database";
import { LecturerId } from "@g13/domain/lecturers";
import type { CreateLecturerInput, LecturerLifecycleInput, UpdateLecturerInput } from "./schemas";

import { visibleReview } from "../reviews/repository";

const activeCourse = isNull(courses.deletedAt);
const activeLecturer = isNull(lecturers.deletedAt);

export const adminLecturerSearchColumns = adminSearchColumns(lecturerSearchFields, {
  name: lecturers.name,
  id: lecturers.id,
});

async function allocateLecturerId(db: DrizzleDatabase, name: string): Promise<LecturerId> {
  const id = await allocateCatalogId(name, "lecturer", (pattern) =>
    db.select({ id: lecturers.id }).from(lecturers).where(like(lecturers.id, pattern)),
  );
  return LecturerId.make(id);
}

export function selectAdminLecturerRows(
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
  return Database.query(async (db) => {
    return db
      .select({
        id: lecturers.id,
        name: lecturers.name,
        deletedAt: lecturers.deletedAt,
        reviewCount: sql<number>`count(${reviews.id})`,
      })
      .from(lecturers)
      .leftJoin(reviews, eq(reviews.lecturerId, lecturers.id))
      .where(where)
      .groupBy(lecturers.id)
      .orderBy(asc(lecturers.name), asc(lecturers.id))
      .limit(page.limit)
      .offset(page.offset);
  });
}

export function countAdminLecturers(counts: Record<string, SQL<number>>, where: SQL | undefined) {
  return Database.query(async (db) => {
    const [result] = await db.select(counts).from(lecturers).where(where);
    return result;
  });
}

export function createLecturerRecord(input: CreateLecturerInput) {
  return Database.query(async (db) => {
    const id = await allocateLecturerId(db, input.name);
    const [created] = await db
      .insert(lecturers)
      .values({
        id,
        name: input.name,
      })
      .returning({
        id: lecturers.id,
        name: lecturers.name,
        deletedAt: lecturers.deletedAt,
      });
    return created;
  });
}

export function updateLecturerRecord(input: UpdateLecturerInput) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(lecturers)
      .set({ name: input.name })
      .where(and(eq(lecturers.id, input.lecturerId), isNull(lecturers.deletedAt)))
      .returning({ id: lecturers.id });
    return updated !== undefined;
  });
}

export function setLecturerDeletedState(input: LecturerLifecycleInput) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(lecturers)
      .set({ deletedAt: input.action === "delete" ? new Date() : null })
      .where(
        and(
          eq(lecturers.id, input.lecturerId),
          input.action === "delete" ? isNull(lecturers.deletedAt) : isNotNull(lecturers.deletedAt),
        ),
      )
      .returning({ id: lecturers.id });
    return updated !== undefined;
  });
}

async function getCourseCatalog(db: DrizzleDatabase) {
  return db
    .select({ id: courses.id, code: courses.code, nameId: courses.nameId, nameEn: courses.nameEn })
    .from(courses)
    .where(activeCourse)
    .orderBy(asc(courses.code));
}

export function getLecturerDirectoryData() {
  return Database.query(async (db) => {
    const [courseRows, lecturerRows, courseReviewRows] = await Promise.all([
      getCourseCatalog(db),
      db
        .select({
          id: lecturers.id,
          name: lecturers.name,
          reviewCount: sql<number>`count(${reviews.id})`,
          clarityAverage: sql<number | null>`avg(${reviews.clarity})`,
          supportAverage: sql<number | null>`avg(${reviews.support})`,
          organizationAverage: sql<number | null>`avg(${reviews.organization})`,
        })
        .from(lecturers)
        .leftJoin(reviews, and(eq(reviews.lecturerId, lecturers.id), visibleReview))
        .where(activeLecturer)
        .groupBy(lecturers.id)
        .orderBy(asc(lecturers.name)),
      db
        .select({
          lecturerId: reviews.lecturerId,
          courseId: courses.id,
          code: courses.code,
          nameId: courses.nameId,
          nameEn: courses.nameEn,
          clarityAverage: sql<number>`avg(${reviews.clarity})`,
          supportAverage: sql<number>`avg(${reviews.support})`,
          organizationAverage: sql<number>`avg(${reviews.organization})`,
        })
        .from(reviews)
        .innerJoin(lecturers, and(eq(lecturers.id, reviews.lecturerId), activeLecturer))
        .innerJoin(courses, eq(courses.id, reviews.courseId))
        .where(visibleReview)
        .groupBy(reviews.lecturerId, courses.id)
        .orderBy(asc(courses.code)),
    ]);

    return {
      courses: courseRows,
      lecturers: lecturerRows,
      courseAggregates: courseReviewRows,
    };
  });
}

export function getLecturerDetailData(lecturerId: LecturerId) {
  return Database.query(async (db) => {
    const [summary, courseRows] = await Promise.all([
      db
        .select({
          id: lecturers.id,
          name: lecturers.name,
          reviewCount: sql<number>`count(${reviews.id})`,
          clarityAverage: sql<number | null>`avg(${reviews.clarity})`,
          supportAverage: sql<number | null>`avg(${reviews.support})`,
          organizationAverage: sql<number | null>`avg(${reviews.organization})`,
        })
        .from(lecturers)
        .leftJoin(reviews, and(eq(reviews.lecturerId, lecturers.id), visibleReview))
        .where(and(eq(lecturers.id, lecturerId), activeLecturer))
        .groupBy(lecturers.id),
      db
        .select({
          id: courses.id,
          code: courses.code,
          nameId: courses.nameId,
          nameEn: courses.nameEn,
        })
        .from(reviews)
        .innerJoin(courses, eq(courses.id, reviews.courseId))
        .where(and(eq(reviews.lecturerId, lecturerId), visibleReview))
        .groupBy(courses.id)
        .orderBy(asc(sql`min(${reviews.createdAt})`), asc(courses.id)),
    ]);
    const [lecturer] = summary;
    return lecturer ? { lecturer, courses: courseRows } : null;
  });
}
