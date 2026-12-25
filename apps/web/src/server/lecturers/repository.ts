import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { courses } from "@g13/db/schema/courses";
import { lecturerCourses } from "@g13/db/schema/curricula";
import { lecturers } from "@g13/db/schema/lecturers";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { LecturerId } from "@g13/domain/lecturers";
import type { Lecturer } from "@g13/domain/lecturers";
import { adminSearchColumns } from "../admin/search";
import { allocateTableId } from "../admin/slug";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { visibleReview } from "../reviews/repository";
import { lecturerSearchFields } from "./schemas";
import type { CreateLecturerInput, UpdateLecturerInput } from "./schemas";

const activeLecturer = isNull(lecturers.deletedAt);

const courseSummaryColumns = {
  id: courses.id,
  code: courses.code,
  nameId: courses.nameId,
  nameEn: courses.nameEn,
};

export const lecturerRatingColumns = {
  id: lecturers.id,
  name: lecturers.name,
  reviewCount: sql<number>`count(${reviews.id})`,
  clarityAverage: sql<number | null>`avg(${reviews.clarity})`,
  supportAverage: sql<number | null>`avg(${reviews.support})`,
  organizationAverage: sql<number | null>`avg(${reviews.organization})`,
};

function selectLecturerRatings(db: DrizzleDatabase, where: SQL | undefined) {
  return db
    .select(lecturerRatingColumns)
    .from(lecturers)
    .leftJoin(reviews, and(eq(reviews.lecturerId, lecturers.id), visibleReview))
    .where(where)
    .groupBy(lecturers.id);
}

export const adminLecturerSearchColumns = adminSearchColumns(lecturerSearchFields, {
  name: lecturers.name,
  id: lecturers.id,
});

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

export function createLecturerRecord(input: CreateLecturerInput) {
  return Database.query(async (db) => {
    const id = LecturerId.make(await allocateTableId(db, lecturers, input.name, "lecturer"));
    const [created] = await db.insert(lecturers).values({ id, name: input.name }).returning({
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

export const getLecturerDirectoryData = Database.query(async (db) => {
  // One D1 round trip: the batch runs both aggregates together.
  const [lecturerRows, courseReviewRows] = await db.batch([
    selectLecturerRatings(db, activeLecturer).orderBy(asc(lecturers.name)),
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
      selectLecturerRatings(db, and(eq(lecturers.id, lecturerId), activeLecturer)),
      db
        .select(courseSummaryColumns)
        .from(reviews)
        .innerJoin(courses, eq(courses.id, reviews.courseId))
        .where(and(eq(reviews.lecturerId, lecturerId), visibleReview))
        .groupBy(courses.id)
        .orderBy(asc(sql`min(${reviews.createdAt})`), asc(courses.id)),
      db
        .select(courseSummaryColumns)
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
