import { Schema } from "effect";
import { LecturerId } from "@g13/domain/lecturers";
import { adminPageInput, softDeleteLifecycleInput, softDeleteStatuses } from "../admin/schemas";

export const LecturerDetailInput = Schema.toStandardSchemaV1(
  Schema.Struct({ lecturerId: LecturerId }),
);

export type LecturerStatus = (typeof softDeleteStatuses)[number];

export const LecturerPageInput = adminPageInput(softDeleteStatuses);

const lecturerFields = {
  name: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter a lecturer name." }),
    Schema.isMaxLength(120, { message: "Lecturer name must be 120 characters or fewer." }),
  ),
};

export const LecturerFields = Schema.toStandardSchemaV1(Schema.Struct(lecturerFields));
export type LecturerFields = typeof LecturerFields.Type;

export const CreateLecturerInput = LecturerFields;
export type CreateLecturerInput = LecturerFields;

export const UpdateLecturerInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...lecturerFields, lecturerId: LecturerId }),
);
export type UpdateLecturerInput = typeof UpdateLecturerInput.Type;

export const LecturerLifecycleInput = softDeleteLifecycleInput("lecturerId", LecturerId);
export type LecturerLifecycleInput = typeof LecturerLifecycleInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const lecturerSearchFields = ["name", "id"] as const;
