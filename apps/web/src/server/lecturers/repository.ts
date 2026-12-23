import { adminSearchColumns } from "../admin/search";
import { lecturerSearchFields } from "./schemas";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { allocateCatalogId, hasIdPrefix } from "../admin/slug";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { LecturerId } from "@g13/domain/lecturers";
import type { Lecturer } from "@g13/domain/lecturers";
import type { CreateLecturerInput, LecturerLifecycleInput, UpdateLecturerInput } from "./schemas";

import { visibleReview } from "../reviews/repository";

const activeLecturer = isNull(lecturers.deletedAt);

export const adminLecturerSearchColumns = adminSearchColumns(lecturerSearchFields, {
  name: lecturers.name,
  id: lecturers.id,
});

async function allocateLecturerId(db: DrizzleDatabase, name: string): Promise<LecturerId> {
  const id = await allocateCatalogId(name, "lecturer", (prefix) =>
    db.select({ id: lecturers.id }).from(lecturers).where(hasIdPrefix(lecturers.id, prefix)),
  );
  return LecturerId.make(id);
}

export function selectAdminLecturerRows(
  db: DrizzleDatabase,
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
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
}

/** A tab is non-empty: one indexed row, never an aggregate over the table. */
export function hasAdminLecturerRows(db: DrizzleDatabase, where: SQL | undefined) {
  return db.select({ present: lecturers.id }).from(lecturers).where(where).limit(1);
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

export function setLecturerDeletedState(input: LecturerLifecycleInput, now: number) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(lecturers)
      .set({ deletedAt: input.action === "delete" ? new Date(now) : null })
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

export const getLecturerDirectoryData = Database.query(async (db) => {
  // One D1 round trip: the batch runs both aggregates together.
  const [lecturerRows, courseReviewRows] = await db.batch([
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
    lecturers: lecturerRows,
    courseAggregates: courseReviewRows,
  };
});

export function getLecturerDetailData(lecturerId: LecturerId) {
  return Database.query(async (db) => {
    const [summary, courseRows, taughtRows] = await db.batch([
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
      db
        .select({
          id: courses.id,
          code: courses.code,
          nameId: courses.nameId,
          nameEn: courses.nameEn,
        })
        .from(lecturerCourses)
        .innerJoin(courses, eq(courses.id, lecturerCourses.courseId))
        .where(and(eq(lecturerCourses.lecturerId, lecturerId), isNull(courses.deletedAt)))
        .orderBy(asc(courses.code), asc(courses.id)),
    ]);
    const [lecturer] = summary;
    return lecturer ? { lecturer, courses: courseRows, taughtCourses: taughtRows } : null;
  });
}

/** Every active lecturer, for the dashboard's relation fields. */
export const getLecturerOptions = Database.query(
  async (db): Promise<Pick<Lecturer, "id" | "name">[]> =>
    db
      .select({ id: lecturers.id, name: lecturers.name })
      .from(lecturers)
      .where(activeLecturer)
      .orderBy(asc(lecturers.name), asc(lecturers.id)),
);
