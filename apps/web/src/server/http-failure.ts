import { Cause, Option, Schema } from "effect";
import { failureStatus } from "./failure-code";
import type { FailureCode } from "./failure-code";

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
