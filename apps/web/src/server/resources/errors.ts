import { Schema } from "effect";

/** The resource is missing, already in the requested state, or the reorder no longer matches. */
export class ResourceActionUnavailable extends Schema.TaggedError<ResourceActionUnavailable>()(
  "ResourceActionUnavailable",
  {},
) {
  readonly status = 409;
  readonly code = "RESOURCE_ACTION_UNAVAILABLE";
}

/**
 * A validation message from the server. Declared failures arrive as `{ code }`
 * objects and keep the generic fallback; only a rejected payload is an Error.
 */
export function resourceMutationErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  return error.message.trim() || undefined;
}
