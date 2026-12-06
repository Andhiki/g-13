import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import {
  CurriculumCourseId,
  CurriculumId,
  Placement,
  prerequisiteTimings,
} from "@g13/domain/curricula";

export const CurriculumEditionInput = Schema.toStandardSchemaV1(
  Schema.Struct({ curriculumId: Schema.NullOr(CurriculumId) }),
);
export type CurriculumEditionInput = typeof CurriculumEditionInput.Type;

const curriculumCourseFields = {
  curriculumId: CurriculumId,
  curriculumCourseId: CurriculumCourseId,
};

export const LinkCatalogCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...curriculumCourseFields, courseId: Schema.NullOr(CourseId) }),
);
export type LinkCatalogCourseInput = typeof LinkCatalogCourseInput.Type;

/** Replaces the course's prerequisites of one timing with exactly these courses. */
export const SetPrerequisitesInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    ...curriculumCourseFields,
    timing: Schema.Literals(prerequisiteTimings),
    prerequisiteIds: Schema.Array(CurriculumCourseId).check(Schema.isMaxLength(200)),
  }),
);
export type SetPrerequisitesInput = typeof SetPrerequisitesInput.Type;

export const CourseCurriculaInput = Schema.toStandardSchemaV1(
  Schema.Struct({ courseId: CourseId }),
);

// TanStack parses `?edition=2026` as a number, so numeric IDs arrive as numbers.
function searchId(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** The curriculum page's URL: the open edition and course. Malformed values are dropped. */
export function validateCurriculumPageSearch(search: Record<string, unknown>): {
  edition?: string;
  course?: string;
} {
  return { edition: searchId(search.edition), course: searchId(search.course) };
}

export const CourseSyllabusInput = Schema.toStandardSchemaV1(
  Schema.Struct({ curriculumId: CurriculumId, curriculumCourseId: CurriculumCourseId }),
);

/** What a moderator writes for a curriculum course: its printed code and titles. */
const curriculumCourseDetails = {
  code: Schema.Trim.check(
    Schema.isMaxLength(40, { message: "Code must be 40 characters or fewer." }),
  ),
  title: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter the Indonesian title." }),
    Schema.isMaxLength(200, { message: "Title must be 200 characters or fewer." }),
  ),
  englishTitle: Schema.Trim.check(
    Schema.isMaxLength(200, { message: "Title must be 200 characters or fewer." }),
  ),
};

/** The course form's fields; the ID is fixed once the course exists. */
export const CurriculumCourseDetails = Schema.toStandardSchemaV1(
  Schema.Struct({
    id: Schema.Trim.check(
      Schema.isMinLength(1, { message: "Enter an ID." }),
      Schema.isMaxLength(128, { message: "ID must be 128 characters or fewer." }),
    ),
    ...curriculumCourseDetails,
  }),
);
export type CurriculumCourseDetails = typeof CurriculumCourseDetails.Type;

/** A new course in an edition, with the placement it is listed under. */
export const CreateCurriculumCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    curriculumId: CurriculumId,
    id: CurriculumCourseId,
    ...curriculumCourseDetails,
    placement: Placement,
  }),
);
export type CreateCurriculumCourseInput = typeof CreateCurriculumCourseInput.Type;

export const UpdateCurriculumCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...curriculumCourseFields, ...curriculumCourseDetails }),
);
export type UpdateCurriculumCourseInput = typeof UpdateCurriculumCourseInput.Type;

export const CurriculumCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct(curriculumCourseFields),
);
export type CurriculumCourseInput = typeof CurriculumCourseInput.Type;

/** Adds a placement, or replaces the one at `position` when it is set. */
export const SavePlacementInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    ...curriculumCourseFields,
    position: Schema.NullOr(Schema.Int),
    placement: Placement,
  }),
);
export type SavePlacementInput = typeof SavePlacementInput.Type;

export const DeletePlacementInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...curriculumCourseFields, position: Schema.Int }),
);
export type DeletePlacementInput = typeof DeletePlacementInput.Type;
