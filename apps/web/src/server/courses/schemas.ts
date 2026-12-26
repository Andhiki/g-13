import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import { adminPageInput, softDeleteLifecycleInput, softDeleteStatuses } from "../admin/schemas";

export type CourseStatus = (typeof softDeleteStatuses)[number];

export const CoursePageInput = adminPageInput(softDeleteStatuses);

const courseFields = {
  code: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter a course code." }),
    Schema.isMaxLength(40, { message: "Course code must be 40 characters or fewer." }),
  ),
  nameId: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter an Indonesian course name." }),
    Schema.isMaxLength(200, { message: "Course name must be 200 characters or fewer." }),
  ),
  nameEn: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter an English course name." }),
    Schema.isMaxLength(200, { message: "Course name must be 200 characters or fewer." }),
  ),
};

export const CourseFields = Schema.toStandardSchemaV1(Schema.Struct(courseFields));
export type CourseFields = typeof CourseFields.Type;

export const CreateCourseInput = CourseFields;
export type CreateCourseInput = CourseFields;

export const UpdateCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({ nameId: courseFields.nameId, nameEn: courseFields.nameEn, courseId: CourseId }),
);
export type UpdateCourseInput = typeof UpdateCourseInput.Type;

export const CourseLifecycleInput = softDeleteLifecycleInput("courseId", CourseId);
export type CourseLifecycleInput = typeof CourseLifecycleInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const courseSearchFields = ["code", "nameId", "nameEn", "id"] as const;
