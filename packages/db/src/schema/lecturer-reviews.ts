import type { CourseId } from "@g13/domain/courses";
import type { LecturerId } from "@g13/domain/lecturers";
import { reviewStatuses } from "@g13/domain/reviews";
import type { ReviewId, ReviewPendingReason } from "@g13/domain/reviews";
import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { courses } from "./courses";
import { lecturers } from "./lecturers";

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").$type<ReviewId>().primaryKey(),
    lecturerId: text("lecturer_id")
      .$type<LecturerId>()
      .notNull()
      .references(() => lecturers.id),
    courseId: text("course_id")
      .$type<CourseId>()
      .notNull()
      .references(() => courses.id),
    termLabel: text("term_label").notNull(),
    authorName: text("author_name").notNull(),
    clarity: integer("clarity").notNull(),
    support: integer("support").notNull(),
    organization: integer("organization").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: reviewStatuses }).notNull().default("published"),
    /** Set when a submission is held; null for reviews that published directly or predate it. */
    pendingReasons: text("pending_reasons", { mode: "json" }).$type<
      readonly ReviewPendingReason[]
    >(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("reviews_lecturer_course_idx").on(table.lecturerId, table.courseId),
    index("reviews_status_deleted_idx").on(table.status, table.deletedAt),
    // Serves lecturer-scoped reads (profile page, its review list) as an index seek on
    // (lecturer_id, status, deleted_at) instead of a scan of every published review.
    index("reviews_lecturer_status_deleted_idx").on(
      table.lecturerId,
      table.status,
      table.deletedAt,
    ),
    // The admin course list left-joins reviews on course_id, which no other index leads with.
    index("reviews_course_idx").on(table.courseId),
    check(
      "reviews_ratings_range",
      sql`${table.clarity} between 1 and 5 and ${table.support} between 1 and 5 and ${table.organization} between 1 and 5`,
    ),
    check("reviews_status_valid", sql`${table.status} in ('pending', 'published', 'hidden')`),
  ],
);

export const reviewLikes = sqliteTable(
  "review_likes",
  {
    reviewId: text("review_id")
      .$type<ReviewId>()
      .notNull()
      .references(() => reviews.id),
    browserId: text("browser_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    primaryKey({ columns: [table.reviewId, table.browserId] }),
    index("review_likes_browser_id_idx").on(table.browserId),
  ],
);

export const reviewSubmissionLimits = sqliteTable(
  "review_submission_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [index("review_submission_limits_expires_at_idx").on(table.expiresAt)],
);
