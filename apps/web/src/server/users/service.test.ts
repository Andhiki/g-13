import { UserId } from "@g13/domain/users";
import { testActor } from "../actor.test-support";
import { expect, it } from "bun:test";
import { runDatabase, runDatabaseResult } from "../database.test-support";
import { createDatabase } from "@g13/db/client";
import { authUser } from "@g13/db/schema/auth";
import { eq, sql } from "drizzle-orm";
import { createTestPlatformProxy } from "@/test/database";
import { approveUserRole, inspectUsers } from "./service";

it("enforces admin-only account approval and role updates", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const now = new Date();
    await db.insert(authUser).values([
      {
        id: UserId.make("admin"),
        name: "Administrator",
        email: "admin@example.test",
        role: "admin",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: UserId.make("maintainer"),
        name: "Maintainer",
        email: "maintainer@example.test",
        role: "maintainer",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: UserId.make("user"),
        name: "New User",
        email: "user@example.test",
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    const admin = testActor("admin", "admin");

    for (const role of [undefined, null, "user", "maintainer"] as const) {
      const actor = testActor("actor", role);
      expect(await runDatabaseResult(db, inspectUsers(actor))).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
      expect(
        await runDatabaseResult(
          db,
          approveUserRole(actor, { userId: UserId.make("user"), role: "admin" }),
        ),
      ).toEqual({
        data: null,
        error: "FORBIDDEN",
      });
    }

    // Admin cannot change their own role or update missing users.
    expect(
      await runDatabaseResult(
        db,
        approveUserRole(admin, { userId: UserId.make("admin"), role: "user" }),
      ),
    ).toEqual({
      data: null,
      error: "FORBIDDEN",
    });
    expect(
      await runDatabaseResult(
        db,
        approveUserRole(admin, { userId: UserId.make("missing"), role: "admin" }),
      ),
    ).toEqual({
      data: null,
      error: "NOT_FOUND",
    });

    const initial = await runDatabase(db, inspectUsers(admin));
    expect(initial.hasRows).toEqual({ all: true, pending: true, approved: true });
    expect(
      (await runDatabase(db, inspectUsers(admin, 0, "pending"))).rows.map((row) => row.id),
    ).toEqual([UserId.make("user")]);

    const approvedAt = Date.UTC(2026, 0, 1);
    expect(
      await runDatabaseResult(
        db,
        approveUserRole(admin, { userId: UserId.make("user"), role: "maintainer" }),
        { now: approvedAt },
      ),
    ).toEqual({
      data: { userId: UserId.make("user"), role: "maintainer" },
      error: null,
    });
    const [approved] = await db
      .select({ updatedAt: authUser.updatedAt })
      .from(authUser)
      .where(eq(authUser.id, UserId.make("user")));
    expect(approved?.updatedAt).toEqual(new Date(approvedAt));
    expect((await runDatabase(db, inspectUsers(admin))).hasRows).toEqual({
      all: true,
      pending: false,
      approved: true,
    });

    await runDatabaseResult(
      db,
      approveUserRole(admin, { userId: UserId.make("user"), role: "user" }),
    );
    expect((await runDatabase(db, inspectUsers(admin))).hasRows).toEqual({
      all: true,
      pending: true,
      approved: true,
    });

    // Unknown persisted roles fail closed as pending.
    await db
      .update(authUser)
      .set({ role: sql`'unknown'` })
      .where(eq(authUser.id, UserId.make("user")));
    expect(
      (await runDatabase(db, inspectUsers(admin, 0, "pending"))).rows.map((row) => row.id),
    ).toEqual([UserId.make("user")]);
  } finally {
    await platform.dispose();
  }
}, 30_000);
