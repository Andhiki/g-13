/** Every role, without the `effect` schemas in `users.ts`, so pages can check roles without downloading them. */
export const userRoles = ["user", "maintainer", "admin"] as const;
export type UserRole = (typeof userRoles)[number];
