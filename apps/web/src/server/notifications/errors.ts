import { Schema } from "effect";

/** The notification does not exist or is not visible to the viewer. */
export class NotificationNotFound extends Schema.TaggedError<NotificationNotFound>()(
  "NotificationNotFound",
  {},
) {
  readonly status = 404;
  readonly code = "NOT_FOUND";
}
