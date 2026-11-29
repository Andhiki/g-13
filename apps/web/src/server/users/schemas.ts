import { Schema } from "effect";

export const userStatuses = ["all", "pending", "approved"] as const;
export type UserStatus = (typeof userStatuses)[number];

export const UserPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    offset: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
    status: Schema.Literals(userStatuses),
  }),
);

export const AssignRoleInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    userId: Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(100)),
    role: Schema.Literals(["user", "maintainer", "admin"]),
  }),
);
export type AssignRoleInput = typeof AssignRoleInput.Type;
