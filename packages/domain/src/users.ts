import { Schema } from "effect";
import { IdString } from "./id";
import { userRoles } from "./roles";

export const UserId = IdString.pipe(Schema.brand("UserId"));
export type UserId = typeof UserId.Type;

export const UserRole = Schema.Literals(userRoles);
export type UserRole = typeof UserRole.Type;

/** The signed-in user an operation runs for. */
export type Actor = { readonly id: UserId; readonly role?: UserRole | null };
