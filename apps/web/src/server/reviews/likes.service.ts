import { Effect } from "effect";
import { ClientIp } from "../request-identity";
import { RequesterUnknown, ReviewNotFound } from "./errors";
import { ReviewRateLimit } from "./rate-limit";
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
  yield* rateLimit.consume({ ip, browserId: input.browserId }, "like");
  const likeCount = yield* writeReviewLike(input);
  if (likeCount === null) return yield* new ReviewNotFound();
  return { reviewId: input.reviewId, liked: input.liked, likeCount };
});
