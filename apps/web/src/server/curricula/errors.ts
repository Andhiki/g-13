import { CurriculumCourseId } from "@g13/domain/curricula";
import { Schema } from "effect";

const editRejectionReasons = ["id-taken", "in-rules", "last-placement"] as const;
const prerequisiteRejectionReasons = ["unknown", "self", "cycle"] as const;
const isEditRejectionReason = Schema.is(Schema.Literals(editRejectionReasons));
const isPrerequisiteRejectionReason = Schema.is(Schema.Literals(prerequisiteRejectionReasons));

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
 * A curriculum edit that would leave the edition inconsistent: `id-taken`, another course has the
 * ID; `in-rules`, the edition's planning rules name the course; `last-placement`, a course keeps
 * at least one placement.
 */
export class CurriculumEditRejected extends Schema.TaggedError<CurriculumEditRejected>()(
  "CurriculumEditRejected",
  { reason: Schema.Literals(editRejectionReasons) },
) {
  readonly code = "CONFLICT";
  get details() {
    return { reason: this.reason };
  }
}

/** Why a curriculum edit was rejected, for the message the dashboard shows. */
export function curriculumEditRejection(
  error: unknown,
): CurriculumEditRejected["reason"] | undefined {
  if (typeof error !== "object" || error === null || !("reason" in error)) return undefined;
  return isEditRejectionReason(error.reason) ? error.reason : undefined;
}

/**
 * The prerequisites would be unsatisfiable: a course of another edition, the course
 * itself, or a cycle that needs a course to be taken before itself. `cycle` lists that
 * cycle in the order the courses would be taken, starting and ending with the same course.
 */
export class PrerequisiteRejected extends Schema.TaggedError<PrerequisiteRejected>()(
  "PrerequisiteRejected",
  {
    reason: Schema.Literals(prerequisiteRejectionReasons),
    cycle: Schema.optionalKey(Schema.Array(CurriculumCourseId)),
  },
) {
  readonly code = "INVALID_INPUT";
  get details() {
    return { reason: this.reason, cycle: this.cycle };
  }
}

/** Why a prerequisite change was rejected, for the toast the dashboard shows. */
export function prerequisiteRejection(
  error: unknown,
): { reason: PrerequisiteRejected["reason"]; cycle: readonly string[] } | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("reason" in error) ||
    !isPrerequisiteRejectionReason(error.reason)
  ) {
    return undefined;
  }
  const cycle: unknown = "cycle" in error ? error.cycle : undefined;
  return {
    reason: error.reason,
    cycle: Array.isArray(cycle)
      ? cycle.filter((id: unknown): id is string => typeof id === "string")
      : [],
  };
}
