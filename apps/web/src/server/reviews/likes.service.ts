import { Clock, Effect } from "effect";
import { ClientIp } from "../request-identity";
import { RequesterUnknown, ReviewNotFound, ReviewRateLimited } from "./errors";
import { ReviewRateLimit, reviewRateLimitResetAt } from "./rate-limit";
import { getVisibleReviewId, writeReviewLike } from "./repository";
import type { ReviewLikeInput } from "./schemas";

export const setReviewLike = Effect.fn("setReviewLike")(function* (input: ReviewLikeInput) {
  yield* Effect.annotateCurrentSpan("review.id", input.reviewId);
  const ip = yield* ClientIp;
  if (!ip) return yield* new RequesterUnknown();
  if (!(yield* getVisibleReviewId(input.reviewId))) {
    return yield* new ReviewNotFound();
  }
  const rateLimit = yield* ReviewRateLimit;
  const rateLimitResult = yield* rateLimit.allow({ ip, browserId: input.browserId }, "like");
  if (!rateLimitResult.allowed) {
    const resetAt = reviewRateLimitResetAt(yield* Clock.currentTimeMillis);
    console.warn({ action: "like", bucket: rateLimitResult.bucket, resetAt });
    return yield* new ReviewRateLimited({ resetAt });
  }
  const { reviewId, browserId, liked } = input;
  const likeCount = yield* writeReviewLike({ reviewId, browserId, liked });
  return { reviewId, liked, likeCount };
});
