import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { authUser } from "@g13/db/schema/auth";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import type { UserId } from "@g13/domain/users";
import type { AssignRoleInput, UserStatus } from "./schemas";

/** What each status tab holds, shared by the page query and its probes. */
const userStatusConditions: Record<UserStatus, SQL | undefined> = {
  all: undefined,
  approved: inArray(authUser.role, ["admin", "maintainer"]),
  pending: notInArray(authUser.role, ["admin", "maintainer"]),
};

const userSummaryColumns = {
  id: authUser.id,
  name: authUser.name,
  email: authUser.email,
  image: authUser.image,
  createdAt: authUser.createdAt,
};

export function listAdminUsers(db: DrizzleDatabase, offset: number, status: UserStatus) {
  return db
    .select({ ...userSummaryColumns, role: authUser.role })
    .from(authUser)
    .where(userStatusConditions[status])
    .orderBy(asc(authUser.name), asc(authUser.id))
    .limit(51)
    .offset(offset);
}

export function getAdminUser(userId: UserId) {
  return Database.query(async (db) => {
    const [user] = await db
      .select({ ...userSummaryColumns, role: authUser.role })
      .from(authUser)
      .where(eq(authUser.id, userId));
    return user ?? null;
  });
}

export function listNewestPendingUsers(db: DrizzleDatabase, limit: number) {
  return db
    .select(userSummaryColumns)
    .from(authUser)
    .where(userStatusConditions.pending)
    .orderBy(desc(authUser.createdAt), desc(authUser.id))
    .limit(limit);
}

/** One row when the tab holds anything; tab badges never count. */
export function selectUserHasRows(db: DrizzleDatabase, status: UserStatus) {
  return db
    .select({ present: authUser.id })
    .from(authUser)
    .where(userStatusConditions[status])
    .limit(1);
}

/** The dashboard card shows a real number of waiting accounts. */
export function countPendingUsers(db: DrizzleDatabase) {
  return db
    .select({ total: sql<number>`count(*)` })
    .from(authUser)
    .where(userStatusConditions.pending);
}

export function assignUserRole(actorId: UserId, input: AssignRoleInput, now: number) {
  return Database.query(async (db) => {
    const actorIsAdmin = sql`exists (
      select 1 from auth_user as actor
      where actor.id = ${actorId} and actor.role = 'admin'
    )`;
    const keepsAdmin = sql`(
      ${authUser.role} <> 'admin'
      or ${input.role} = 'admin'
      or (select count(*) from auth_user as admins where admins.role = 'admin') > 1
    )`;
    const [user] = await db
      .update(authUser)
      .set({ role: input.role, updatedAt: new Date(now) })
      .where(and(eq(authUser.id, input.userId), actorIsAdmin, keepsAdmin))
      .returning({ id: authUser.id });
    return user !== undefined;
  });
}
