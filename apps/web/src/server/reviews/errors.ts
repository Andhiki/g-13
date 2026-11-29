export const REVIEW_ERRORS = Object.freeze({
  INVALID: "invalid",
  UNAVAILABLE: "unavailable",
  RATE_LIMIT: "rate-limit",
  CAPTCHA: "captcha",
});

export type ReviewOperationError = (typeof REVIEW_ERRORS)[keyof typeof REVIEW_ERRORS];

export type ReviewOperationResult<T> =
  | { data: T; error: null }
  | { data: null; error: Exclude<ReviewOperationError, typeof REVIEW_ERRORS.RATE_LIMIT> }
  | { data: null; error: typeof REVIEW_ERRORS.RATE_LIMIT; resetAt: number };

export const MODERATION_ERRORS = Object.freeze({
  FORBIDDEN: "FORBIDDEN",
  // Includes missing, deleted, and otherwise ineligible reviews for the requested transition.
  REVIEW_ACTION_UNAVAILABLE: "REVIEW_ACTION_UNAVAILABLE",
});

export type ModerationOperationError = (typeof MODERATION_ERRORS)[keyof typeof MODERATION_ERRORS];

export type ModerationOperationResult<T> =
  { data: T; error: null } | { data: null; error: ModerationOperationError };
