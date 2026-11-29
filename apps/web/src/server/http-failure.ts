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

/** The request has no signed-in session. */
export class Unauthenticated extends Schema.TaggedError<Unauthenticated>()("Unauthenticated", {}) {
  readonly status = 401;
  readonly code = "UNAUTHENTICATED";
}

/** The signed-in user lacks the permission this operation needs. */
export class Forbidden extends Schema.TaggedError<Forbidden>()("Forbidden", {}) {
  readonly status = 403;
  readonly code = "FORBIDDEN";
}

/** A rejected server-function payload; the client receives the first issue's message. */
export class InvalidInput extends Schema.TaggedError<InvalidInput>()("InvalidInput", {
  message: Schema.String,
}) {
  readonly status = 400;
  readonly code = "INVALID_INPUT";
  get details() {
    return { message: this.message };
  }
}

/** The `code` a server function failed with, or undefined for any other error. */
export function failureCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" ? error.code : undefined;
}

/** The message of a rejected payload, for forms that show it next to the fields. */
export function invalidInputMessage(error: unknown): string | undefined {
  if (failureCode(error) !== "INVALID_INPUT") return undefined;
  if (typeof error !== "object" || error === null) return undefined;
  if (!("message" in error) || typeof error.message !== "string") return undefined;
  return error.message.trim() || undefined;
}
