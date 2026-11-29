import { Schema } from "effect";

/** The course is missing or already in the requested state. */
export class CourseActionUnavailable extends Schema.TaggedError<CourseActionUnavailable>()(
  "CourseActionUnavailable",
  {},
) {
  readonly status = 409;
  readonly code = "COURSE_ACTION_UNAVAILABLE";
}

/** Another course already uses this code. */
export class CourseCodeTaken extends Schema.TaggedError<CourseCodeTaken>()("CourseCodeTaken", {}) {
  readonly status = 409;
  readonly code = "COURSE_CODE_TAKEN";
}
