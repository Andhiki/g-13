import { Schema } from "effect";

/** The course is missing or already in the requested state. */
export class CourseActionUnavailable extends Schema.TaggedError<CourseActionUnavailable>()(
  "CourseActionUnavailable",
  {},
) {
  readonly code = "CONFLICT";
}

/** Another course already uses this code. */
export class CourseCodeTaken extends Schema.TaggedError<CourseCodeTaken>()("CourseCodeTaken", {}) {
  readonly code = "CONFLICT";
}
