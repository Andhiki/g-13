import { Effect } from "effect";
import { canModerate } from "@g13/auth";
import { loadAdminList } from "../admin/list";
import { Database } from "../database";
import { Forbidden } from "../http-failure";
import { ReviewActionUnavailable } from "./errors";
import type { ModerateReviewInput } from "./moderation";
import {
  countModerationReviews,
  getModerationReview,
  moderateReview,
  moderationSearchColumns,
  moderationStatusCondition,
  selectModerationReviews,
} from "./repository";
import { reviewStatuses, type ReviewStatus } from "./schemas";

type Actor = { id: string; role?: string | null };

export const inspectReviews = Effect.fn("inspectReviews")(function* (
  actor: Actor,
  offset = 0,
  status: ReviewStatus = "all",
  query = "",
) {
  const data = yield* Database.query((db) =>
    loadAdminList(
      {
        canView: canModerate,
        statuses: reviewStatuses,
        statusCondition: moderationStatusCondition,
        searchColumns: moderationSearchColumns,
        rows: (where, rowsPage) => selectModerationReviews(db, where, rowsPage),
        count: (counts, where) => countModerationReviews(db, counts, where),
      },
      actor,
      { offset, status, query },
    ),
  );
  if (!data) return yield* new Forbidden();
  return data;
});

export const inspectReview = Effect.fn("inspectReview")(function* (actor: Actor, reviewId: string) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  return yield* Database.query((db) => getModerationReview(db, reviewId));
});

export const moderateLecturerReview = Effect.fn("moderateLecturerReview")(function* (
  actor: Actor,
  input: ModerateReviewInput,
) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  if (!(yield* Database.query((db) => moderateReview(db, input)))) {
    return yield* new ReviewActionUnavailable();
  }
  return { reviewId: input.reviewId, action: input.action };
});
