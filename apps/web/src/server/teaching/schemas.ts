import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";

export const CourseTeachingInput = Schema.toStandardSchemaV1(Schema.Struct({ courseId: CourseId }));

export const LecturerTeachingInput = Schema.toStandardSchemaV1(
  Schema.Struct({ lecturerId: LecturerId }),
);

/** Replaces the course's active lecturers with exactly these. */
export const SetCourseLecturersInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    courseId: CourseId,
    lecturerIds: Schema.Array(LecturerId).check(Schema.isMaxLength(200)),
  }),
);
export type SetCourseLecturersInput = typeof SetCourseLecturersInput.Type;

/** Replaces the lecturer's active courses with exactly these. */
export const SetLecturerCoursesInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    lecturerId: LecturerId,
    courseIds: Schema.Array(CourseId).check(Schema.isMaxLength(500)),
  }),
);
export type SetLecturerCoursesInput = typeof SetLecturerCoursesInput.Type;
