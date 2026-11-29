import { Schema } from "effect";
import { IdString } from "./id";

export const CourseId = IdString.pipe(Schema.brand("CourseId"));
export type CourseId = typeof CourseId.Type;

export const Course = Schema.Struct({
  id: CourseId,
  code: Schema.String,
  nameId: Schema.String,
  nameEn: Schema.String,
  deletedAt: Schema.NullOr(Schema.Date),
});
export type Course = typeof Course.Type;
