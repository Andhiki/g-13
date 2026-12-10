import { Schema } from "effect";

/** The record being edited, or one of the records to link, is missing or deleted. */
export class TeachingRecordUnavailable extends Schema.TaggedError<TeachingRecordUnavailable>()(
  "TeachingRecordUnavailable",
  {},
) {
  readonly code = "CONFLICT";
}
