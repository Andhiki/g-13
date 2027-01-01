import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import {
  CurriculumCourseId,
  CurriculumId,
  finalSemester,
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

/**
 * Adds and removes prerequisites of one timing; the course's others stay as they are. Added ones
 * are listed after `after`, first when it is null, or last when the course no longer has it.
 */
export const SetPrerequisitesInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    ...curriculumCourseFields,
    timing: Schema.Literals(prerequisiteTimings),
    add: Schema.Array(CurriculumCourseId).check(Schema.isMaxLength(200)),
    after: Schema.NullOr(CurriculumCourseId),
    remove: Schema.Array(CurriculumCourseId).check(Schema.isMaxLength(200)),
  }),
);
export type SetPrerequisitesInput = typeof SetPrerequisitesInput.Type;

export const CourseCurriculaInput = Schema.toStandardSchemaV1(
  Schema.Struct({ courseId: CourseId }),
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

/**
 * A placement as a moderator writes it. Reading stays lenient: one stored semester out of range
 * must not stop the whole catalog from loading.
 */
const PlacementInput = Schema.Struct({
  ...Placement.fields,
  semester: Schema.NullOr(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: finalSemester })),
  ),
});

/** A new course in an edition, with the placement it is listed under. */
export const CreateCurriculumCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    curriculumId: CurriculumId,
    id: CurriculumCourseId,
    ...curriculumCourseDetails,
    placement: PlacementInput,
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
    placement: PlacementInput,
  }),
);
export type SavePlacementInput = typeof SavePlacementInput.Type;

export const DeletePlacementInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...curriculumCourseFields, position: Schema.Int }),
);
export type DeletePlacementInput = typeof DeletePlacementInput.Type;
