import { expect } from "bun:test";
import { UserId } from "@g13/domain/users";
import type { Actor, UserRole } from "@g13/domain/users";
import type { TestResult } from "./database.test-support";

/** A signed-in user for service tests. */
export function testActor(id: string, role: UserRole | null = null): Actor {
  return { id: UserId.make(id), role };
}

export const nonModeratorRoles = [undefined, null, "user"] as const;
export const nonAdminRoles = [undefined, null, "user", "maintainer"] as const;

export function errorResult(error: string, details: Record<string, unknown> = {}) {
  return { data: null, error, ...details };
}

export async function expectForbiddenForRoles(
  roles: readonly (UserRole | null | undefined)[],
  ...checks: ((actor: Actor) => Promise<TestResult<unknown>>)[]
) {
  for (const role of roles) {
    const actor = testActor("user", role);
    for (const check of checks) {
      expect(await check(actor)).toEqual(errorResult("FORBIDDEN"));
    }
  }
}
