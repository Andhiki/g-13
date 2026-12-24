// Apart from http-failure.ts so the browser can read failure codes without loading Effect.

/**
 * Every code a server function can fail with, and the HTTP status it answers
 * with. A failure declares only its code; the status always comes from here.
 * The client branches on these codes and owns the message it shows for each.
 * Add a code only when a screen needs to react to it differently.
 */
export const failureStatus = {
  /** The payload or a business rule on it was rejected; `message` may say why. */
  INVALID_INPUT: 400,
  CAPTCHA_REJECTED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  /** The target exists but is not in a state that allows the action. */
  CONFLICT: 409,
  /** `resetAt` says when the allowance renews. */
  RATE_LIMITED: 429,
  /** Any failure the server did not declare; its detail is only logged. */
  INTERNAL_ERROR: 500,
  /** A dependency the operation needs is unavailable; retrying later may work. */
  UNAVAILABLE: 503,
} as const;

export type FailureCode = keyof typeof failureStatus;

function isFailureCode(value: string): value is FailureCode {
  return Object.hasOwn(failureStatus, value);
}

/** The `code` a server function failed with, or undefined for any other error. */
export function failureCode(error: unknown): FailureCode | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" && isFailureCode(error.code) ? error.code : undefined;
}

/** The message of a rejected payload, for forms that show it next to the fields. */
export function invalidInputMessage(error: unknown): string | undefined {
  if (failureCode(error) !== "INVALID_INPUT") return undefined;
  if (typeof error !== "object" || error === null) return undefined;
  if (!("message" in error) || typeof error.message !== "string") return undefined;
  return error.message.trim() || undefined;
}
