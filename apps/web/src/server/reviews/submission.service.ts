import { Cause, Clock, Effect, Exit } from "effect";
import { ReviewId, type ReviewPendingReason } from "@g13/domain/reviews";
import { dispatchNotification } from "../notifications/dispatch";
import { ClientIp } from "../request-identity";
import {
  CaptchaRejected,
  RequesterUnknown,
  ReviewRateLimited,
  ReviewReferenceNotFound,
} from "./errors";
import {
  ModerationTracing,
  type ModerationTraceRecord,
  type OmniModerationObservation,
  type QwenModerationObservation,
} from "./langfuse";
import { ReviewRateLimit, reviewRateLimitResetAt } from "./rate-limit";
import { createReview, getReviewReferences } from "./repository";
import type { ReviewSubmission } from "./schemas";
import { ReviewContextualScreening, type ContextualScreeningRun } from "./contextual";
import { screenReviewTextDetailed, type ReviewScreeningOutcome } from "./screening";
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
  const tracing = yield* ModerationTracing;
  const moderationStartedAtMs = yield* Clock.currentTimeMillis;
  const lowRating = hasLowRating(review);
  let omniObservation: OmniModerationObservation | undefined;
  let qwenObservation: QwenModerationObservation | undefined;
  let observedScreening: ReviewScreeningOutcome | undefined;

  const { pendingReasons, status } = yield* Effect.gen(function* () {
    const screeningRun = yield* screenReviewTextDetailed(screeningInput);
    omniObservation = screeningRun.omni;
    const screening = screeningRun.outcome;
    observedScreening = screening;
    // Held reviews skip the contextual model so they never consume Groq quota.
    const contextualService = yield* ReviewContextualScreening;
    const contextualRun: ContextualScreeningRun | null =
      screening === "clear" && !lowRating
        ? contextualService.screenDetailed
          ? yield* contextualService.screenDetailed(screeningInput)
          : { result: yield* contextualService.screen(screeningInput) }
        : null;
    qwenObservation = contextualRun?.observation;
    const contextual = contextualRun ? contextualRun.result : "clear";
    const pendingReasons: ReviewPendingReason[] = [];
    if (lowRating) pendingReasons.push("low-rating");
    if (screening !== "clear") pendingReasons.push(screening);
    if (contextual === "contextual") pendingReasons.push("contextual");
    else if (contextual === "unscorable") pendingReasons.push("unscorable");
    const status: "pending" | "published" = pendingReasons.length ? "pending" : "published";
    return { screening, contextual, pendingReasons, status };
  }).pipe(
    Effect.onExit((exit) =>
      Effect.gen(function* () {
        const endedAtMs = yield* Clock.currentTimeMillis;
        const record: ModerationTraceRecord = Exit.isSuccess(exit)
          ? {
              route: "publishLecturerReview",
              pipeline: "lecturer-review-moderation",
              input: screeningInput,
              startedAtMs: moderationStartedAtMs,
              endedAtMs,
              screening: exit.value.screening,
              contextual:
                exit.value.screening === "clear" && !lowRating ? exit.value.contextual : "skipped",
              lowRating,
              status: exit.value.status,
              ...(omniObservation ? { omni: omniObservation } : {}),
              ...(qwenObservation ? { qwen: qwenObservation } : {}),
            }
          : {
              route: "publishLecturerReview",
              pipeline: "lecturer-review-moderation",
              input: screeningInput,
              startedAtMs: moderationStartedAtMs,
              endedAtMs,
              screening: observedScreening ?? "unscorable",
              contextual: qwenObservation?.verdict ?? "skipped",
              lowRating,
              status: "pending",
              ...(omniObservation ? { omni: omniObservation } : {}),
              ...(qwenObservation ? { qwen: qwenObservation } : {}),
              error: String(Cause.squash(exit.cause)),
            };
        yield* Effect.ignoreCause(tracing.record(record));
      }),
    ),
  );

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
