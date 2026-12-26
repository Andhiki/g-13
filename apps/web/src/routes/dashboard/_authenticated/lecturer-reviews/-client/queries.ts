import { loadModerationReview, loadModerationReviews } from "@/server/reviews/handler";
import {
  adminQueryOptions,
  createAdminListQuery,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const moderationReviewsQuery = createAdminListQuery("reviews", "all", loadModerationReviews);

export const moderationReviewQuery = (reviewId: string) =>
  adminQueryOptions(["admin", "review", reviewId] as const, () =>
    loadModerationReview({ data: { reviewId } }),
  );
