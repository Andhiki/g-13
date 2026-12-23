import { expect, it } from "bun:test";
import { canManageUsers, canModerate, hasPermission, isAllowlistedAdmin, isRole } from "./index";

it("recognizes valid roles with isRole", () => {
  expect(isRole("admin")).toBe(true);
  expect(isRole("maintainer")).toBe(true);
  expect(isRole("user")).toBe(true);
  for (const value of [undefined, null, "", "moderator", "ADMIN", 123]) {
    expect(isRole(value)).toBe(false);
  }
});

it("checks role permissions via hasPermission", () => {
  expect(hasPermission("admin", "moderate")).toBe(true);
  expect(hasPermission("admin", "manage-users")).toBe(true);
  expect(hasPermission("maintainer", "moderate")).toBe(true);
  expect(hasPermission("maintainer", "manage-users")).toBe(false);
  expect(hasPermission("user", "moderate")).toBe(false);
  expect(hasPermission("user", "manage-users")).toBe(false);
  expect(hasPermission(null, "moderate")).toBe(false);
  expect(hasPermission(undefined, "manage-users")).toBe(false);
});

it("allows only explicit privileged roles to moderate", () => {
  expect(canModerate("admin")).toBe(true);
  expect(canModerate("maintainer")).toBe(true);
  for (const role of [undefined, null, "", "user", "moderator", "admin,user", "ADMIN"]) {
    expect(canModerate(role)).toBe(false);
    expect(canManageUsers(role)).toBe(false);
  }
});

it("elevates only explicitly allowlisted bootstrap emails", () => {
  const allowlist = ["andhikiandre@gmail.com", "second@example.test"];
  const allowed = (email: unknown, list = allowlist, emailVerified: unknown = true) =>
    isAllowlistedAdmin({ email, emailVerified }, list);
  expect(allowed("andhikiandre@gmail.com")).toBe(true);
  expect(allowed("  AndhikiAndre@Gmail.com ")).toBe(true);
  expect(allowed("someone@example.test")).toBe(false);
  expect(allowed("")).toBe(false);
  expect(allowed(undefined)).toBe(false);
  expect(allowed("andhikiandre@gmail.com", [])).toBe(false);
  for (const emailVerified of [false, undefined, null]) {
    expect(isAllowlistedAdmin({ email: "andhikiandre@gmail.com", emailVerified }, allowlist)).toBe(
      false,
    );
  }
});
