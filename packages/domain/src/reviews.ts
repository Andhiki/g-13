import { Schema } from "effect";
import { CourseId } from "./courses";
import { IdString } from "./id";
import { LecturerId } from "./lecturers";

export const ReviewId = IdString.pipe(Schema.brand("ReviewId"));
export type ReviewId = typeof ReviewId.Type;

export const reviewStatuses = ["pending", "published", "hidden"] as const;
export const ReviewStatus = Schema.Literals(reviewStatuses);
export type ReviewStatus = typeof ReviewStatus.Type;

/** Why a submitted review waits for moderation instead of publishing. */
export const reviewPendingReasons = [
  "low-rating",
  "contact-details",
  "moderation",
  "contextual",
  "profanity",
  "unscorable",
] as const;
export const ReviewPendingReason = Schema.Literals(reviewPendingReasons);
export type ReviewPendingReason = typeof ReviewPendingReason.Type;

const Rating = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 }));

export const Review = Schema.Struct({
  id: ReviewId,
  lecturerId: LecturerId,
  courseId: CourseId,
  termLabel: Schema.String,
  authorName: Schema.String,
  clarity: Rating,
  support: Rating,
  organization: Rating,
  body: Schema.String,
  status: ReviewStatus,
  /** Set when a submission is held; null for reviews that published directly or predate it. */
  pendingReasons: Schema.NullOr(Schema.Array(ReviewPendingReason)),
  createdAt: Schema.Date,
  deletedAt: Schema.NullOr(Schema.Date),
});
export type Review = typeof Review.Type;
