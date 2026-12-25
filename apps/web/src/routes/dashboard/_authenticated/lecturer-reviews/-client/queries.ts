import type { ReviewStatus } from "@/server/reviews/schemas";
import { loadModerationReview, loadModerationReviews } from "@/server/reviews/handler";
import {
  adminQueryOptions,
  adminRefetchOnFocus,
  createAdminListQuery,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const moderationReviewsQuery = createAdminListQuery<
  ReviewStatus,
  Awaited<ReturnType<typeof loadModerationReviews>>
>("reviews", "all", loadModerationReviews);

export const moderationReviewQuery = (reviewId: string) =>
  adminQueryOptions(
    ["admin", "review", reviewId] as const,
    () => loadModerationReview({ data: { reviewId } }),
    { refetchOnWindowFocus: adminRefetchOnFocus },
  );
