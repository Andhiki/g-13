import { userRoles } from "@g13/domain/roles";
import type { UserRole } from "@g13/domain/users";

export type Permission = "moderate" | "manage-users";

export function isRole(value: unknown): value is UserRole {
  return typeof value === "string" && (userRoles as readonly string[]).includes(value);
}

export function canModerate(role: unknown): role is "maintainer" | "admin" {
  return role === "admin" || role === "maintainer";
}

export function canManageUsers(role: unknown): role is "admin" {
  return role === "admin";
}

const permissionChecks: Record<Permission, (role: UserRole) => boolean> = {
  moderate: canModerate,
  "manage-users": canManageUsers,
};

export function hasPermission(role: UserRole | null | undefined, permission: Permission): boolean {
  return role !== null && role !== undefined && permissionChecks[permission](role);
}

/**
 * Bootstrap policy: only emails listed in the server-only ADMIN_EMAILS
 * configuration may be elevated to admin automatically. The list is checked
 * against an email GitHub has verified so a public visitor cannot claim it.
 */
export function isAllowlistedAdmin(
  user: { email?: unknown; emailVerified?: unknown },
  allowlist: readonly string[],
): boolean {
  if (user.emailVerified !== true || typeof user.email !== "string") return false;
  const normalized = user.email.trim().toLowerCase();
  return normalized.length > 0 && allowlist.some((entry) => entry === normalized);
}
