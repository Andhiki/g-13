import { describe, expect, test } from "bun:test";
import { actionError } from "./action-error";

describe("actionError", () => {
  test("explains an ended session and a lost role instead of a generic failure", () => {
    expect(actionError({ code: "UNAUTHENTICATED" }, "Could not save.")).toContain("session ended");
    expect(actionError({ code: "FORBIDDEN" }, "Could not save.")).toContain("role no longer");
  });

  test("a screen's own reason wins for its code only", () => {
    const reasons = { CONFLICT: "Another course already uses this code." };
    expect(actionError({ code: "CONFLICT" }, "Could not save.", reasons)).toBe(reasons.CONFLICT);
    expect(actionError({ code: "INTERNAL_ERROR" }, "Could not save.", reasons)).toBe(
      "Could not save. Check your connection and try again.",
    );
  });

  test("a dropped connection falls back without asking for a refresh", () => {
    const message = actionError(new TypeError("Failed to fetch"), "Could not save.");
    expect(message).toStartWith("Could not save.");
    expect(message).not.toMatch(/refresh/i);
  });
});
