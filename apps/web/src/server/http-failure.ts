import { Cause, Option, Schema } from "effect";

/**
 * Every code a server function can fail with, and the HTTP status it answers
 * with. A failure declares only its code; the status always comes from here.
 * The client branches on these codes and owns the message it shows for each.
 * Add a code only when a screen needs to react to it differently.
 */
const failureStatus = {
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

/**
 * An expected failure a server function reports to the client: a catalog
 * `code`, and optional details sent alongside it as `{ code, ...details }`.
 */
export interface HttpFailure {
  readonly code: FailureCode;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly headers?: Readonly<Record<string, string>>;
}

export type FailureResponse = {
  status: number;
  body: { code: FailureCode } & Record<string, unknown>;
  headers: Readonly<Record<string, string>>;
};

/**
 * What the client receives when a server function fails. Declared failures
 * answer with their code's status (and 5xx failures are also reported through
 * `reportDefect`); anything else is reported through `reportDefect` and masked
 * as a 500.
 */
export function failureResponse(
  cause: Cause.Cause<HttpFailure>,
  reportDefect: (cause: Cause.Cause<HttpFailure>) => void = logUnexpectedFailure,
): FailureResponse {
  const failure = Cause.findErrorOption(cause);
  if (Option.isSome(failure)) {
    const { code, details, headers = {} } = failure.value;
    const status = failureStatus[code];
    if (status >= 500) reportDefect(cause);
    return { status, body: { ...details, code }, headers };
  }
  reportDefect(cause);
  return { status: failureStatus.INTERNAL_ERROR, body: { code: "INTERNAL_ERROR" }, headers: {} };
}

/** Logs a failure nobody declared, for when no reporter is listening. */
export function logUnexpectedFailure(cause: Cause.Cause<unknown>): void {
  console.error("Unexpected server operation failure", Cause.pretty(cause));
}

/** The request has no signed-in session. */
export class Unauthenticated extends Schema.TaggedError<Unauthenticated>()("Unauthenticated", {}) {
  readonly code = "UNAUTHENTICATED";
}

/** The signed-in user lacks the permission this operation needs. */
export class Forbidden extends Schema.TaggedError<Forbidden>()("Forbidden", {}) {
  readonly code = "FORBIDDEN";
}

/** A rejected server-function payload; the client receives the first issue's message. */
export class InvalidInput extends Schema.TaggedError<InvalidInput>()("InvalidInput", {
  message: Schema.String,
}) {
  readonly code = "INVALID_INPUT";
  get details() {
    return { message: this.message };
  }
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
