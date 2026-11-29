import type { createDatabase } from "@g13/db/client";
import type { ReviewPendingReason } from "@g13/db/schema/lecturer-reviews";
import { dispatchNotification } from "@/server/notifications";

import { allowReviewAction, reviewRateLimitResetAt } from "./rate-limit";
import { createReview, getReviewReferences } from "./repository";
import { screenReviewContext, type ReviewContextualProvider } from "./review-contextual";
import { screenReviewText, type ReviewModerationProvider } from "./review-screening";
import { REVIEW_ERRORS, type ReviewOperationResult } from "../-shared/errors";
import type { ReviewSubmission } from "../-shared/submission-schema";

type Database = ReturnType<typeof createDatabase>;

/** Any rating of 2 or lower holds a review for moderation. */
function hasLowRating(review: ReviewSubmission) {
  return Math.min(review.clarity, review.support, review.organization) <= 2;
}

/**
 * Runs the whole submission policy, in order: captcha, requester identity,
 * lecturer/course references, rate limit, text screening, then the
 * publish-or-hold decision. A failed step never consumes a later one (a
 * rejected captcha does not use up the rate limit).
 */
export async function submitReview(
  db: Database,
  review: ReviewSubmission,
  context: {
    ip: string | null;
    browserId?: string | null;
    secret: string;
    now?: number;
    /** Verifies this submission's captcha token; fails closed. */
    verifyCaptcha: () => Promise<boolean>;
    provider: ReviewModerationProvider;
    /** Contextual model that runs only for reviews still eligible to publish. */
    contextualProvider: ReviewContextualProvider;
  },
): Promise<ReviewOperationResult<{ reviewId: string; status: "pending" | "published" }>> {
  if (!(await context.verifyCaptcha())) return { data: null, error: REVIEW_ERRORS.CAPTCHA };
  const ip = context.ip;
  if (!ip) return { data: null, error: REVIEW_ERRORS.UNAVAILABLE };
  const references = await getReviewReferences(db, review);
  if (!references) return { data: null, error: REVIEW_ERRORS.INVALID };
  const now = context.now ?? Date.now();
  if (
    !(await allowReviewAction(
      db,
      { ip, browserId: context.browserId, secret: context.secret, now },
      "submission",
    ))
  ) {
    return { data: null, error: REVIEW_ERRORS.RATE_LIMIT, resetAt: reviewRateLimitResetAt(now) };
  }
  const { anonymous, ...values } = review;
  const reviewId = crypto.randomUUID();
  const authorName = anonymous ? "Anonymous" : review.authorName;
  const screeningInput = anonymous
    ? { body: review.body }
    : { body: review.body, displayName: authorName };
  const screening = await screenReviewText(screeningInput, context.provider);
  const lowRating = hasLowRating(review);
  // Held reviews skip the contextual model so they never consume Groq quota.
  const contextual =
    screening === "clear" && !lowRating
      ? await screenReviewContext(screeningInput, context.contextualProvider)
      : "clear";
  const pendingReasons: ReviewPendingReason[] = [];
  if (lowRating) pendingReasons.push("low-rating");
  if (screening !== "clear") pendingReasons.push(screening);
  if (contextual === "contextual") pendingReasons.push("contextual");
  else if (contextual === "unscorable") pendingReasons.push("unscorable");
  const status = pendingReasons.length ? "pending" : "published";
  await createReview(db, {
    ...values,
    id: reviewId,
    authorName,
    pendingReasons: pendingReasons.length ? pendingReasons : null,
    status,
  });
  if (status === "pending") {
    try {
      await dispatchNotification(db, {
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: reviewId,
        payload: {
          lecturerId: review.lecturerId,
          lecturerName: references.lecturerName,
          courseCode: references.courseCode,
          termLabel: review.termLabel,
          authorName,
          anonymous,
        },
        dedupeKey: `review.created:${reviewId}`,
        recipients: { roles: ["admin", "maintainer"] },
        now: context.now,
      });
    } catch {
      // Notification delivery is non-blocking for review submission.
    }
  }
  return { data: { reviewId, status }, error: null };
}
