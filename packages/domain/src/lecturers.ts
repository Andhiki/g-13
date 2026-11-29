import { Schema } from "effect";
import { IdString } from "./id";

export const LecturerId = IdString.pipe(Schema.brand("LecturerId"));
export type LecturerId = typeof LecturerId.Type;

export const Lecturer = Schema.Struct({
  id: LecturerId,
  name: Schema.String,
  deletedAt: Schema.NullOr(Schema.Date),
});
export type Lecturer = typeof Lecturer.Type;
