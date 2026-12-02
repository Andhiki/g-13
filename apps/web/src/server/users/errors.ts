import { Schema } from "effect";

/** No account has this id. */
export class UserNotFound extends Schema.TaggedError<UserNotFound>()("UserNotFound", {}) {
  readonly code = "NOT_FOUND";
}
