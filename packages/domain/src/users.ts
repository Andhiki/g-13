import { Schema } from "effect";
import { IdString } from "./id";

export const UserId = IdString.pipe(Schema.brand("UserId"));
export type UserId = typeof UserId.Type;

export const userRoles = ["user", "maintainer", "admin"] as const;
export const UserRole = Schema.Literals(userRoles);
export type UserRole = typeof UserRole.Type;

export const User = Schema.Struct({
  id: UserId,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
  role: UserRole,
  createdAt: Schema.Date,
});
export type User = typeof User.Type;

/** The signed-in user an operation runs for. */
export type Actor = { readonly id: UserId; readonly role?: UserRole | null };
