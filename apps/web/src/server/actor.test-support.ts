import { UserId, type Actor, type UserRole } from "@g13/domain/users";

/** A signed-in user for service tests. */
export function testActor(id: string, role: UserRole | null = null): Actor {
  return { id: UserId.make(id), role };
}
