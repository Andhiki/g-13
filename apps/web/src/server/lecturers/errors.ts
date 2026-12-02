import { Schema } from "effect";

/** The lecturer is missing or already in the requested state. */
export class LecturerActionUnavailable extends Schema.TaggedError<LecturerActionUnavailable>()(
  "LecturerActionUnavailable",
  {},
) {
  readonly code = "CONFLICT";
}
