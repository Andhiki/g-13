import { UserId } from "@g13/domain/users";
import { expect, it } from "bun:test";
import { authUser } from "@g13/db/schema/auth";
import { eq, sql } from "drizzle-orm";
import {
  errorResult,
  expectForbiddenForRoles,
  nonAdminRoles,
  testActor,
} from "../actor.test-support";
import { withTestDatabase } from "../database.test-support";
import { makeAuthUser } from "../fixtures.test-support";
import { approveUserRole, inspectUser, inspectUsers } from "./service";

it(
  "enforces admin-only account approval and role updates",
  () =>
    withTestDatabase(async (db, { run, result }) => {
      const createdAt = new Date();
      await db
        .insert(authUser)
        .values([
          makeAuthUser("admin", { name: "Administrator", role: "admin", createdAt }),
          makeAuthUser("maintainer", { name: "Maintainer", role: "maintainer", createdAt }),
          makeAuthUser("user", { name: "New User", emailVerified: true, createdAt }),
        ]);
      const admin = testActor("admin", "admin");

      await expectForbiddenForRoles(
        nonAdminRoles,
        (actor) => result(inspectUsers(actor)),
        (actor) => result(inspectUser(actor, UserId.make("user"))),
        (actor) => result(approveUserRole(actor, { userId: UserId.make("user"), role: "admin" })),
      );

      // Admin cannot change their own role or update missing users.
      expect(
        await result(approveUserRole(admin, { userId: UserId.make("admin"), role: "user" })),
      ).toEqual(errorResult("FORBIDDEN"));
      expect(
        await result(approveUserRole(admin, { userId: UserId.make("missing"), role: "admin" })),
      ).toEqual(errorResult("NOT_FOUND"));

      // An access request links to one account, on whichever page it is.
      expect(await run(inspectUser(admin, UserId.make("user")))).toMatchObject({
        email: "user@example.test",
        role: "user",
      });
      expect(await run(inspectUser(admin, UserId.make("missing")))).toBeNull();

      const initial = await run(inspectUsers(admin));
      expect(initial.hasRows).toEqual({ all: true, pending: true, approved: true });
      expect((await run(inspectUsers(admin, 0, "pending"))).rows.map((row) => row.id)).toEqual([
        UserId.make("user"),
      ]);

      const approvedAt = Date.UTC(2026, 0, 1);
      expect(
        await result(approveUserRole(admin, { userId: UserId.make("user"), role: "maintainer" }), {
          now: approvedAt,
        }),
      ).toEqual({
        data: { userId: UserId.make("user"), role: "maintainer" },
        error: null,
      });
      const [approved] = await db
        .select({ updatedAt: authUser.updatedAt })
        .from(authUser)
        .where(eq(authUser.id, UserId.make("user")));
      expect(approved?.updatedAt).toEqual(new Date(approvedAt));
      expect((await run(inspectUsers(admin))).hasRows).toEqual({
        all: true,
        pending: false,
        approved: true,
      });

      await result(approveUserRole(admin, { userId: UserId.make("user"), role: "user" }));
      expect((await run(inspectUsers(admin))).hasRows).toEqual({
        all: true,
        pending: true,
        approved: true,
      });

      // Unknown persisted roles fail closed as pending.
      await db
        .update(authUser)
        .set({ role: sql`'unknown'` })
        .where(eq(authUser.id, UserId.make("user")));
      expect((await run(inspectUsers(admin, 0, "pending"))).rows.map((row) => row.id)).toEqual([
        UserId.make("user"),
      ]);
    }),
  30_000,
);
