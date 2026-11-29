import { Schema } from "effect";

/** No account has this id. */
export class UserNotFound extends Schema.TaggedError<UserNotFound>()("UserNotFound", {}) {
  readonly status = 404;
  readonly code = "USER_NOT_FOUND";
}
