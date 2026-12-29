import { Schema } from "effect";

/** The captcha token did not verify. */
export class CaptchaRejected extends Schema.TaggedError<CaptchaRejected>()("CaptchaRejected", {}) {
  readonly code = "CAPTCHA_REJECTED";
}

/** Turnstile could not say whether the token is valid; `message` is the reason. */
export class CaptchaUnavailable extends Schema.TaggedError<CaptchaUnavailable>()(
  "CaptchaUnavailable",
  { message: Schema.String },
) {
  readonly code = "UNAVAILABLE";
}

/** The requester's IP is unknown, so rate limits cannot apply. */
export class RequesterUnknown extends Schema.TaggedError<RequesterUnknown>()(
  "RequesterUnknown",
  {},
) {
  readonly code = "UNAVAILABLE";
}

/** The submitted lecturer or course does not exist or was deleted. */
export class ReviewReferenceNotFound extends Schema.TaggedError<ReviewReferenceNotFound>()(
  "ReviewReferenceNotFound",
  {},
) {
  readonly code = "NOT_FOUND";
}

/** The review is missing or not publicly visible. */
export class ReviewNotFound extends Schema.TaggedError<ReviewNotFound>()("ReviewNotFound", {}) {
  readonly code = "NOT_FOUND";
}

/** The requester used up this hour's allowance; it resets at `resetAt`. */
export class ReviewRateLimited extends Schema.TaggedError<ReviewRateLimited>()(
  "ReviewRateLimited",
  { resetAt: Schema.Finite },
) {
  readonly code = "RATE_LIMITED";
  get details() {
    return { resetAt: this.resetAt };
  }
  get headers() {
    return { "Retry-After": String(Math.max(0, Math.ceil((this.resetAt - Date.now()) / 1000))) };
  }
}

/** The review is missing, deleted, or not in a state this moderation action accepts. */
export class ReviewActionUnavailable extends Schema.TaggedError<ReviewActionUnavailable>()(
  "ReviewActionUnavailable",
  {},
) {
  readonly code = "CONFLICT";
}
