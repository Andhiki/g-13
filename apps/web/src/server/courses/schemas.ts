import { Schema } from "effect";
import { AdminPageFields } from "../admin/schemas";

export const courseStatuses = ["active", "deleted"] as const;
export type CourseStatus = (typeof courseStatuses)[number];

export const CoursePageInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...AdminPageFields, status: Schema.Literals(courseStatuses) }),
);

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
const requiredId = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(100));

export const CourseFields = Schema.toStandardSchemaV1(Schema.Struct(courseFields));
export type CourseFields = typeof CourseFields.Type;

export const CreateCourseInput = CourseFields;
export type CreateCourseInput = CourseFields;

export const UpdateCourseInput = Schema.toStandardSchemaV1(
  Schema.Struct({ nameId: courseFields.nameId, nameEn: courseFields.nameEn, courseId: requiredId }),
);
export type UpdateCourseInput = typeof UpdateCourseInput.Type;

export const CourseLifecycleInput = Schema.toStandardSchemaV1(
  Schema.Struct({ courseId: requiredId, action: Schema.Literals(["delete", "restore"]) }),
);
export type CourseLifecycleInput = typeof CourseLifecycleInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const courseSearchFields = ["code", "nameId", "nameEn", "id"] as const;
