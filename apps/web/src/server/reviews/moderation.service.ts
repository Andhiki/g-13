import type { ReviewId } from "@g13/domain/reviews";
import type { Actor } from "@g13/domain/users";
import { asc, desc } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { canModerate } from "@g13/auth";
import { loadAdminList } from "../admin/list";
import { Forbidden } from "../http-failure";
import { ReviewActionUnavailable } from "./errors";
import type { ModerateReviewInput } from "./moderation";
import {
  hasModerationReviewRows,
  getModerationReview,
  moderateReview,
  moderationSearchColumns,
  moderationStatusCondition,
  selectModerationReviews,
} from "./repository";
import { reviewStatuses } from "./schemas";
import type { ReviewStatus } from "./schemas";

export const inspectReviews = Effect.fn("inspectReviews")(function* (
  actor: Actor,
  offset: number = 0,
  status: ReviewStatus = "all",
  query: string = "",
) {
  return yield* loadAdminList(
    {
      canView: canModerate,
      statuses: reviewStatuses,
      statusCondition: moderationStatusCondition,
      searchColumns: moderationSearchColumns,
      // The queue starts with the review that has waited longest.
      rows: (db, where, page) =>
        selectModerationReviews(db, where, page, status === "pending" ? asc : desc),
      hasRows: hasModerationReviewRows,
    },
    actor,
    { offset, status, query },
  );
});

export const inspectReview = Effect.fn("inspectReview")(function* (
  actor: Actor,
  reviewId: ReviewId,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* getModerationReview(reviewId);
});

export const moderateLecturerReview = Effect.fn("moderateLecturerReview")(function* (
  actor: Actor,
  input: ModerateReviewInput,
) {
  yield* Effect.annotateCurrentSpan("review.id", input.reviewId);
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* moderateReview(input, yield* Clock.currentTimeMillis))) {
    return yield* new ReviewActionUnavailable();
  }
  return { reviewId: input.reviewId, action: input.action };
});
