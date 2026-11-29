import { Schema } from "effect";
import { AdminPageFields } from "../admin/schemas";

export const LecturerDetailInput = Schema.toStandardSchemaV1(
  Schema.Struct({ lecturerId: Schema.String.check(Schema.isMinLength(1)) }),
);

export const lecturerStatuses = ["active", "deleted"] as const;
export type LecturerStatus = (typeof lecturerStatuses)[number];

export const LecturerPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...AdminPageFields, status: Schema.Literals(lecturerStatuses) }),
);

const lecturerFields = {
  name: Schema.Trim.check(
    Schema.isMinLength(1, { message: "Enter a lecturer name." }),
    Schema.isMaxLength(120, { message: "Lecturer name must be 120 characters or fewer." }),
  ),
};
const requiredId = Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(100));

export const LecturerFields = Schema.toStandardSchemaV1(Schema.Struct(lecturerFields));
export type LecturerFields = typeof LecturerFields.Type;

export const CreateLecturerInput = LecturerFields;
export type CreateLecturerInput = LecturerFields;

export const UpdateLecturerInput = Schema.toStandardSchemaV1(
  Schema.Struct({ ...lecturerFields, lecturerId: requiredId }),
);
export type UpdateLecturerInput = typeof UpdateLecturerInput.Type;

export const LecturerLifecycleInput = Schema.toStandardSchemaV1(
  Schema.Struct({ lecturerId: requiredId, action: Schema.Literals(["delete", "restore"]) }),
);
export type LecturerLifecycleInput = typeof LecturerLifecycleInput.Type;

/** Fields the admin search matches; the UI may highlight only these. */
export const lecturerSearchFields = ["name", "id"] as const;
