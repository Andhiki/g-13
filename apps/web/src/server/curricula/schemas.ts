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
