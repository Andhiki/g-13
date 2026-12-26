import { Schema } from "effect";
import { UserId, UserRole } from "@g13/domain/users";

export const userStatuses = ["all", "pending", "approved"] as const;
export type UserStatus = (typeof userStatuses)[number];

export const UserPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    offset: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
    status: Schema.Literals(userStatuses),
  }),
);

export const UserRecordInput = Schema.toStandardSchemaV1(Schema.Struct({ userId: UserId }));

export const AssignRoleInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    userId: UserId,
    role: UserRole,
  }),
);
export type AssignRoleInput = typeof AssignRoleInput.Type;
