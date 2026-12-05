import { Schema } from "effect";

/** The edition, or the course within it, does not exist. */
export class CurriculumCourseNotFound extends Schema.TaggedError<CurriculumCourseNotFound>()(
  "CurriculumCourseNotFound",
  {},
) {
  readonly code = "NOT_FOUND";
}

/** The catalog course to link is missing or deleted. */
export class CatalogCourseUnavailable extends Schema.TaggedError<CatalogCourseUnavailable>()(
  "CatalogCourseUnavailable",
  {},
) {
  readonly code = "CONFLICT";
}

/**
 * The prerequisites would be unsatisfiable: a course of another edition, the course
 * itself, or a cycle that needs a course to be taken before itself.
 */
export class PrerequisiteRejected extends Schema.TaggedError<PrerequisiteRejected>()(
  "PrerequisiteRejected",
  { reason: Schema.Literals(["unknown", "self", "cycle"]) },
) {
  readonly code = "INVALID_INPUT";
  get details() {
    return { reason: this.reason };
  }
}

/** Why a prerequisite change was rejected, for the toast the dashboard shows. */
export function prerequisiteRejection(error: unknown): PrerequisiteRejected["reason"] | undefined {
  if (typeof error !== "object" || error === null || !("reason" in error)) return undefined;
  const { reason } = error;
  return reason === "unknown" || reason === "self" || reason === "cycle" ? reason : undefined;
}
