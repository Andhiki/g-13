import { Clock, Effect } from "effect";
import { ReviewId, type ReviewPendingReason } from "@g13/domain/reviews";
import { dispatchNotification } from "../notifications/dispatch";
import { ClientIp } from "../request-identity";
import {
  CaptchaRejected,
  RequesterUnknown,
  ReviewRateLimited,
  ReviewReferenceNotFound,
} from "./errors";
import { ReviewRateLimit, reviewRateLimitResetAt } from "./rate-limit";
import { createReview, getReviewReferences } from "./repository";
import type { ReviewSubmission } from "./schemas";
import { ReviewContextualScreening } from "./contextual";
import { ReviewScreening } from "./screening";
import { Captcha } from "./turnstile";

/** Any rating of 2 or lower holds a review for moderation. */
function hasLowRating(review: ReviewSubmission) {
  return Math.min(review.clarity, review.support, review.organization) <= 2;
}

/**
 * Runs the whole submission policy, in order: captcha, requester identity,
 * lecturer/course references, rate limit, text screening, contextual
 * screening for reviews still eligible to publish, then the
 * publish-or-hold decision. A failed step never consumes a later one (a
 * rejected captcha does not use up the rate limit).
 */
export const submitReview = Effect.fn("submitReview")(function* (
  review: ReviewSubmission,
  submission: { turnstileToken: string; browserId?: string | null },
) {
  const ip = yield* ClientIp;
  const captcha = yield* Captcha;
  if (!(yield* captcha.verify(submission.turnstileToken, ip))) return yield* new CaptchaRejected();
  if (!ip) return yield* new RequesterUnknown();
  const references = yield* getReviewReferences(review);
  if (!references) return yield* new ReviewReferenceNotFound();
  const rateLimit = yield* ReviewRateLimit;
  if (!(yield* rateLimit.allow({ ip, browserId: submission.browserId }, "submission"))) {
    const now = yield* Clock.currentTimeMillis;
    return yield* new ReviewRateLimited({ resetAt: reviewRateLimitResetAt(now) });
  }

  const reviewId = ReviewId.make(crypto.randomUUID());
  const authorName = review.anonymous ? "Anonymous" : review.authorName;
  const screeningInput = review.anonymous
    ? { body: review.body }
    : { body: review.body, displayName: authorName };
  const screening = yield* (yield* ReviewScreening).screen(screeningInput);
  const lowRating = hasLowRating(review);
  // Held reviews skip the contextual model so they never consume Groq quota.
  const contextual =
    screening === "clear" && !lowRating
      ? yield* (yield* ReviewContextualScreening).screen(screeningInput)
      : "clear";
  const pendingReasons: ReviewPendingReason[] = [];
  if (lowRating) pendingReasons.push("low-rating");
  if (screening !== "clear") pendingReasons.push(screening);
  if (contextual === "contextual") pendingReasons.push("contextual");
  else if (contextual === "unscorable") pendingReasons.push("unscorable");
  const status = pendingReasons.length ? "pending" : "published";
  const { lecturerId, courseId, termLabel, clarity, support, organization, body } = review;
  yield* createReview({
    id: reviewId,
    lecturerId,
    courseId,
    termLabel,
    authorName,
    clarity,
    support,
    organization,
    body,
    pendingReasons: pendingReasons.length ? pendingReasons : null,
    status,
  });
  if (status === "pending") {
    // Notification delivery never blocks a submission.
    yield* Effect.exit(
      dispatchNotification({
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: reviewId,
        payload: {
          lecturerId,
          lecturerName: references.lecturerName,
          courseCode: references.courseCode,
          termLabel,
          authorName,
          anonymous: review.anonymous,
        },
        dedupeKey: `review.created:${reviewId}`,
        recipients: { roles: ["admin", "maintainer"] },
      }),
    );
  }
  return { reviewId, status };
});
