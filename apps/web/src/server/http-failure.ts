import { Cause, Option, Schema } from "effect";

/**
 * An expected failure a server function reports to the client: the HTTP status,
 * a stable `code`, and optional details sent alongside it as `{ code, ...details }`.
 */
export interface HttpFailure {
  readonly status: number;
  readonly code: string;
  readonly details?: Readonly<Record<string, unknown>>;
  readonly headers?: Readonly<Record<string, string>>;
}

export type FailureResponse = {
  status: number;
  body: { code: string } & Record<string, unknown>;
  headers: Readonly<Record<string, string>>;
};

/**
 * What the client receives when a server function fails. Declared failures
 * report their own status and code; anything else is logged and masked as a 500.
 */
export function failureResponse(cause: Cause.Cause<HttpFailure>): FailureResponse {
  const failure = Cause.findErrorOption(cause);
  if (Option.isSome(failure)) {
    const { status, code, details, headers = {} } = failure.value;
    return { status, body: { ...details, code }, headers };
  }
  console.error("Unexpected server operation failure", Cause.pretty(cause));
  return { status: 500, body: { code: "INTERNAL_ERROR" }, headers: {} };
}

/** The signed-in user lacks the permission this operation needs. */
export class Forbidden extends Schema.TaggedError<Forbidden>()("Forbidden", {}) {
  readonly status = 403;
  readonly code = "FORBIDDEN";
}
