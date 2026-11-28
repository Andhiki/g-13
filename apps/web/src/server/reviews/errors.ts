import { Schema } from "effect";

/** The `code` each review failure carries to the client. */
export const REVIEW_ERRORS = Object.freeze({
  INVALID: "invalid",
  UNAVAILABLE: "unavailable",
  RATE_LIMIT: "rate-limit",
  CAPTCHA: "captcha",
});

/** The captcha token did not verify. */
export class CaptchaRejected extends Schema.TaggedError<CaptchaRejected>()("CaptchaRejected", {}) {
  readonly status = 400;
  readonly code = REVIEW_ERRORS.CAPTCHA;
}

/** The requester's IP is unknown, so rate limits cannot apply. */
export class RequesterUnknown extends Schema.TaggedError<RequesterUnknown>()(
  "RequesterUnknown",
  {},
) {
  readonly status = 503;
  readonly code = REVIEW_ERRORS.UNAVAILABLE;
}

/** The submitted lecturer or course does not exist or was deleted. */
export class ReviewReferenceNotFound extends Schema.TaggedError<ReviewReferenceNotFound>()(
  "ReviewReferenceNotFound",
  {},
) {
  readonly status = 400;
  readonly code = REVIEW_ERRORS.INVALID;
}

/** The review is missing or not publicly visible. */
export class ReviewNotFound extends Schema.TaggedError<ReviewNotFound>()("ReviewNotFound", {}) {
  readonly status = 404;
  readonly code = REVIEW_ERRORS.INVALID;
}

/** The requester used up this hour's allowance; it resets at `resetAt`. */
export class ReviewRateLimited extends Schema.TaggedError<ReviewRateLimited>()(
  "ReviewRateLimited",
  { resetAt: Schema.Number },
) {
  readonly status = 429;
  readonly code = REVIEW_ERRORS.RATE_LIMIT;
  get details() {
    return { resetAt: this.resetAt };
  }
  get headers() {
    return { "Retry-After": String(Math.max(0, Math.ceil((this.resetAt - Date.now()) / 1_000))) };
  }
}

/** The review is missing, deleted, or not in a state this moderation action accepts. */
export class ReviewActionUnavailable extends Schema.TaggedError<ReviewActionUnavailable>()(
  "ReviewActionUnavailable",
  {},
) {
  readonly status = 409;
  readonly code = "REVIEW_ACTION_UNAVAILABLE";
}
