import { and, asc, desc, eq, gt, inArray, isNull, sql, or, isNotNull } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";
import type { SQLiteSelect } from "drizzle-orm/sqlite-core";
import type { Effect } from "effect";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import type { LecturerId } from "@g13/domain/lecturers";
import type { Review, ReviewId } from "@g13/domain/reviews";
import { reviews, reviewLikes } from "@g13/db/schema/lecturer-reviews";
import type {
  CoursePickerCursor,
  CoursePickerInput,
  LecturerReviewsInput,
  ReviewLikeInput,
  ReviewStatus,
} from "./schemas";
import type { ReviewCourseOption } from "./course-search";
import { titlesByShortName } from "@/courses/short-names";
import { adminSearchColumns } from "../admin/search";
import { Database, sliceKeysetPage } from "../database";
import type { DrizzleDatabase } from "../database";
import { readHandledReviewNotifications } from "../notifications/repository";
import { reviewSearchFields } from "./schemas";
import { reviewTransitions } from "./moderation";
import type { ModerateReviewInput } from "./moderation";

export const visibleReview = and(eq(reviews.status, "published"), isNull(reviews.deletedAt));
const activeCourse = isNull(courses.deletedAt);
const activeLecturer = isNull(lecturers.deletedAt);
const COURSE_PICKER_PAGE_SIZE = 20;

// Substring search over code and both names, ignoring ASCII case, plus short names such as
// "jarkom". `instr` rather than LIKE: D1 rejects LIKE patterns over 50 bytes, which full course
// names exceed.
function courseSearchCondition(query: string): SQL | undefined {
  if (!query) return undefined;
  const contains = (column: SQLWrapper) => sql`instr(lower(${column}), lower(${query})) > 0`;
  const titles = titlesByShortName(query);
  return or(
    contains(courses.code),
    contains(courses.nameId),
    contains(courses.nameEn),
    titles.length > 0 ? inArray(sql`lower(${courses.nameId})`, titles) : undefined,
  );
}

export type CoursePickerPage = {
  rows: ReviewCourseOption[];
  nextCursor: CoursePickerCursor | null;
};

export function getCoursePickerPage(
  input: CoursePickerInput,
): Effect.Effect<CoursePickerPage, never, Database> {
  return Database.query(async (db) => {
    const sortName = input.language === "en" ? courses.nameEn : courses.nameId;
    const cursor = input.cursor;
    // Keyset pagination: rows strictly after (name, id) in (sort name, id) ascending order.
    const afterCursor = cursor
      ? or(gt(sortName, cursor.name), and(eq(sortName, cursor.name), gt(courses.id, cursor.id)))
      : undefined;
    const rows = await db
      .select({
        id: courses.id,
        code: courses.code,
        nameId: courses.nameId,
        nameEn: courses.nameEn,
      })
      .from(courses)
      .where(and(activeCourse, afterCursor, courseSearchCondition(input.query)))
      .orderBy(asc(sortName), asc(courses.id))
      .limit(COURSE_PICKER_PAGE_SIZE + 1);

    return sliceKeysetPage(rows, COURSE_PICKER_PAGE_SIZE, (last) => ({
      name: input.language === "en" ? last.nameEn : last.nameId,
      id: last.id,
    }));
  });
}

const reviewCardFields = {
  id: reviews.id,
  lecturerId: reviews.lecturerId,
  courseId: courses.id,
  code: courses.code,
  nameId: courses.nameId,
  nameEn: courses.nameEn,
  termLabel: reviews.termLabel,
  authorName: reviews.authorName,
  clarity: reviews.clarity,
  support: reviews.support,
  organization: reviews.organization,
  body: reviews.body,
  createdAt: reviews.createdAt,
};

export function getOwnPendingReviews(lecturerId: LecturerId, reviewIds: readonly ReviewId[]) {
  return Database.query((db) => {
    return db
      .select(reviewCardFields)
      .from(reviews)
      .innerJoin(lecturers, and(eq(lecturers.id, reviews.lecturerId), activeLecturer))
      .innerJoin(courses, eq(courses.id, reviews.courseId))
      .where(
        and(
          eq(reviews.lecturerId, lecturerId),
          inArray(reviews.id, [...reviewIds]),
          eq(reviews.status, "pending"),
          isNull(reviews.deletedAt),
        ),
      )
      .orderBy(desc(reviews.createdAt), asc(reviews.id));
  });
}

const LECTURER_REVIEW_PAGE_SIZE = 20;

export function getLecturerReviewRows(input: LecturerReviewsInput) {
  return Database.query(async (db) => {
    const { lecturerId, courseId, order, cursor } = input;
    // Normalize each sort to ascending keys so the cursor uses the same tuple as ORDER BY.
    const rating = sql<number>`(${reviews.clarity} + ${reviews.support} + ${reviews.organization})`;
    const ratingKey = order === "highest" ? sql`-${rating}` : rating;
    const dateKey = order === "oldest" ? reviews.createdAt : sql`-${reviews.createdAt}`;
    const byRating = order === "highest" || order === "lowest";
    const sortKeys = byRating ? [ratingKey, dateKey, reviews.id] : [dateKey, reviews.id];
    const cursorDate = cursor && (order === "oldest" ? cursor.createdAt : -cursor.createdAt);
    const cursorRating = cursor && (order === "highest" ? -cursor.rating : cursor.rating);
    const afterCursor = cursor
      ? sql`(${sql.join(sortKeys, sql`, `)}) > (${byRating ? sql`${cursorRating}, ` : sql.empty()}${cursorDate}, ${cursor.id})`
      : undefined;

    const page = await db
      .select({
        ...reviewCardFields,
        likeCount: sql<number>`(select count(*) from ${reviewLikes} where ${reviewLikes.reviewId} = ${reviews.id})`,
      })
      .from(reviews)
      .innerJoin(lecturers, and(eq(lecturers.id, reviews.lecturerId), activeLecturer))
      .innerJoin(courses, eq(courses.id, reviews.courseId))
      .where(
        and(
          eq(reviews.lecturerId, lecturerId),
          visibleReview,
          courseId === null ? undefined : eq(reviews.courseId, courseId),
          afterCursor,
        ),
      )
      .orderBy(...sortKeys)
      .limit(LECTURER_REVIEW_PAGE_SIZE + 1);
    const { rows, nextCursor } = sliceKeysetPage(page, LECTURER_REVIEW_PAGE_SIZE, (last) => ({
      id: last.id,
      rating: last.clarity + last.support + last.organization,
      createdAt: last.createdAt.getTime(),
    }));
    return { reviews: rows, nextCursor };
  });
}

export function getReviewReferences(references: Pick<Review, "lecturerId" | "courseId">) {
  return Database.query(async (db) => {
    // One D1 round trip: both lookups are independent.
    const [[lecturer], [course]] = await db.batch([
      db
        .select({ id: lecturers.id, name: lecturers.name })
        .from(lecturers)
        .where(and(eq(lecturers.id, references.lecturerId), activeLecturer)),
      db
        .select({ id: courses.id, code: courses.code })
        .from(courses)
        .where(and(eq(courses.id, references.courseId), activeCourse)),
    ]);
    if (!lecturer || !course) return null;
    return { lecturerName: lecturer.name, courseCode: course.code };
  });
}

export function createReview(review: Omit<Review, "createdAt" | "deletedAt">) {
  return Database.query(async (db) => {
    await db.insert(reviews).values(review);
  });
}

export function getVisibleReviewId(reviewId: ReviewId) {
  return Database.query(async (db) => {
    const [review] = await db
      .select({ id: reviews.id })
      .from(reviews)
      .innerJoin(lecturers, and(eq(lecturers.id, reviews.lecturerId), activeLecturer))
      .where(and(eq(reviews.id, reviewId), visibleReview));
    return review?.id ?? null;
  });
}

export function getBrowserReviewLikes(browserId: string) {
  return Database.query(async (db) => {
    const rows = await db
      .select({ reviewId: reviewLikes.reviewId })
      .from(reviewLikes)
      .innerJoin(reviews, eq(reviews.id, reviewLikes.reviewId))
      .innerJoin(lecturers, and(eq(lecturers.id, reviews.lecturerId), activeLecturer))
      .where(and(eq(reviewLikes.browserId, browserId), visibleReview));
    return rows.map((row) => row.reviewId);
  });
}

export function writeReviewLike({ reviewId, browserId, liked }: ReviewLikeInput) {
  return Database.query(async (db) => {
    const change = liked
      ? db.insert(reviewLikes).values({ reviewId, browserId }).onConflictDoNothing()
      : db
          .delete(reviewLikes)
          .where(and(eq(reviewLikes.reviewId, reviewId), eq(reviewLikes.browserId, browserId)));
    const count = db
      .select({ count: sql<number>`count(*)` })
      .from(reviewLikes)
      .where(eq(reviewLikes.reviewId, reviewId));
    const [, [row]] = await db.batch([change, count]);
    return row.count;
  });
}

/** Which reviews each moderation tab holds. The list and its counts share this. */
export function moderationStatusCondition(status: ReviewStatus): SQL | undefined {
  if (status === "all") return undefined;
  if (status === "deleted") return isNotNull(reviews.deletedAt);
  return and(eq(reviews.status, status), isNull(reviews.deletedAt));
}

export const moderationSearchColumns = adminSearchColumns(reviewSearchFields, {
  lecturerName: lecturers.name,
  courseCode: courses.code,
  courseNameId: courses.nameId,
  courseNameEn: courses.nameEn,
  termLabel: reviews.termLabel,
  authorName: reviews.authorName,
  body: reviews.body,
});

const moderationReviewColumns = {
  id: reviews.id,
  lecturerName: lecturers.name,
  courseCode: courses.code,
  courseNameId: courses.nameId,
  courseNameEn: courses.nameEn,
  authorName: reviews.authorName,
  termLabel: reviews.termLabel,
  body: reviews.body,
  clarity: reviews.clarity,
  support: reviews.support,
  organization: reviews.organization,
  status: reviews.status,
  pendingReasons: reviews.pendingReasons,
  deletedAt: reviews.deletedAt,
  createdAt: reviews.createdAt,
};

function withModerationJoins<Q extends SQLiteSelect>(query: Q) {
  return query
    .innerJoin(lecturers, eq(lecturers.id, reviews.lecturerId))
    .innerJoin(courses, eq(courses.id, reviews.courseId));
}

export function selectModerationReviews(
  db: DrizzleDatabase,
  where: SQL | undefined,
  page: { limit: number; offset: number },
  order: typeof asc | typeof desc,
) {
  return withModerationJoins(db.select(moderationReviewColumns).from(reviews).$dynamic())
    .where(where)
    .orderBy(order(reviews.createdAt), order(reviews.id))
    .limit(page.limit)
    .offset(page.offset);
}

export function getModerationReview(reviewId: ReviewId) {
  return Database.query(async (db) => {
    const [review] = await withModerationJoins(
      db.select(moderationReviewColumns).from(reviews).$dynamic(),
    ).where(eq(reviews.id, reviewId));
    return review ?? null;
  });
}

/** A moderation tab is non-empty; the same joins as the rows, capped at one row. */
export function hasModerationReviewRows(db: DrizzleDatabase, where: SQL | undefined) {
  return withModerationJoins(db.select({ present: reviews.id }).from(reviews).$dynamic())
    .where(where)
    .limit(1);
}

/** The pending queue size for the dashboard card; the only remaining count. */
export function countModerationReviews(
  db: DrizzleDatabase,
  counts: Record<string, SQL<number>>,
  where: SQL | undefined,
) {
  return withModerationJoins(db.select(counts).from(reviews).$dynamic()).where(where);
}

/**
 * Applies a moderation action if the review is still in the state the moderator
 * saw and that state allows it. The check and the write are one statement, so
 * concurrent moderators cannot both act on a stale state. Returns false for a
 * missing review or an illegal move. A review that no longer waits also clears
 * its notification for every moderator.
 */
export function moderateReview(input: ModerateReviewInput, now: number) {
  return Database.query(async (db) => {
    const { from, to } = reviewTransitions[input.action];
    const [[updated]] = await db.batch([
      db
        .update(reviews)
        .set(to === "deleted" ? { deletedAt: new Date(now) } : { status: to })
        .where(
          and(
            eq(reviews.id, input.reviewId),
            isNull(reviews.deletedAt),
            eq(reviews.status, input.from),
            inArray(reviews.status, from),
          ),
        )
        .returning({ id: reviews.id }),
      readHandledReviewNotifications(db, input.reviewId, now),
    ]);
    return updated !== undefined;
  });
}
