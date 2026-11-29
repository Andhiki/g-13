import { asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { authUser } from "@g13/db/schema/auth";
import type { AssignRoleInput, UserStatus } from "./schemas";
import { Database } from "../database";

export function listAdminUsers(offset: number, status: UserStatus) {
  return Database.query(async (db) => {
    return db
      .select({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        image: authUser.image,
        role: authUser.role,
        createdAt: authUser.createdAt,
      })
      .from(authUser)
      .where(
        status === "all"
          ? undefined
          : status === "approved"
            ? inArray(authUser.role, ["admin", "maintainer"])
            : notInArray(authUser.role, ["admin", "maintainer"]),
      )
      .orderBy(asc(authUser.name), asc(authUser.id))
      .limit(51)
      .offset(offset);
  });
}

export function listNewestPendingUsers(limit: number) {
  return Database.query(async (db) => {
    return db
      .select({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        image: authUser.image,
        createdAt: authUser.createdAt,
      })
      .from(authUser)
      .where(notInArray(authUser.role, ["admin", "maintainer"]))
      .orderBy(desc(authUser.createdAt), desc(authUser.id))
      .limit(limit);
  });
}

export function getUserCounts() {
  return Database.query(async (db) => {
    const [counts] = await db
      .select({
        all: sql<number>`count(*)`,
        approved: sql<number>`coalesce(sum(case when ${authUser.role} in ('admin', 'maintainer') then 1 else 0 end), 0)`,
        pending: sql<number>`coalesce(sum(case when ${authUser.role} not in ('admin', 'maintainer') then 1 else 0 end), 0)`,
      })
      .from(authUser);
    return counts;
  });
}

export function assignUserRole(input: AssignRoleInput) {
  return Database.query(async (db) => {
    const [user] = await db
      .update(authUser)
      .set({ role: input.role, updatedAt: new Date() })
      .where(eq(authUser.id, input.userId))
      .returning({ id: authUser.id });
    return user !== undefined;
  });
}
