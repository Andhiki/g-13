import { Schema } from "effect";

/** The resource is missing, already in the requested state, or the reorder no longer matches. */
export class ResourceActionUnavailable extends Schema.TaggedError<ResourceActionUnavailable>()(
  "ResourceActionUnavailable",
  {},
) {
  readonly status = 409;
  readonly code = "RESOURCE_ACTION_UNAVAILABLE";
}
