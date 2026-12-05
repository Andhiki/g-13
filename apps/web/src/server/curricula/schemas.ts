import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import { CurriculumCourseId, CurriculumId, prerequisiteTimings } from "@g13/domain/curricula";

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
