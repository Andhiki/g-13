import { Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";

export const CourseTeachingInput = Schema.toStandardSchemaV1(Schema.Struct({ courseId: CourseId }));

export const LecturerTeachingInput = Schema.toStandardSchemaV1(
  Schema.Struct({ lecturerId: LecturerId }),
);

/** Links and unlinks these lecturers; the course's other lecturers stay as they are. */
export const SetCourseLecturersInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    courseId: CourseId,
    add: Schema.Array(LecturerId).check(Schema.isMaxLength(200)),
    remove: Schema.Array(LecturerId).check(Schema.isMaxLength(200)),
  }),
);
export type SetCourseLecturersInput = typeof SetCourseLecturersInput.Type;

/** Links and unlinks these courses; the lecturer's other courses stay as they are. */
export const SetLecturerCoursesInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    lecturerId: LecturerId,
    add: Schema.Array(CourseId).check(Schema.isMaxLength(500)),
    remove: Schema.Array(CourseId).check(Schema.isMaxLength(500)),
  }),
);
export type SetLecturerCoursesInput = typeof SetLecturerCoursesInput.Type;
