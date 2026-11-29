import { expect, test } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { authUser } from "@g13/db/schema/auth";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import { notificationEvents, notifications } from "@g13/db/schema/notifications";
import { approveUserRole } from "../users/service";
import { submitReview } from "../reviews/submission.service";
import { runReviewProgram } from "../reviews/review.test-support";
import { dispatchNotification, pruneOldNotifications } from "./dispatch";
import { createTestPlatformProxy } from "@/test/database";
import { databaseRunners } from "../database.test-support";
import {
  archiveUserNotification,
  inspectNotifications,
  readAllNotifications,
  readNotification,
} from "./service";

async function seedFixtures(db: ReturnType<typeof createDatabase>) {
  const now = new Date("2026-11-19T00:00:00Z");
  await db.insert(authUser).values([
    {
      id: "admin-1",
      name: "Admin One",
      email: "admin1@example.com",
      role: "admin",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "maintainer-1",
      name: "Maintainer One",
      email: "maintainer1@example.com",
      role: "maintainer",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-1",
      name: "New User",
      email: "user1@example.com",
      role: "user",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(lecturers).values({ id: "afiahayati", name: "Afiahayati" });
  await db.insert(courses).values({
    id: "review-2026-PACS262102",
    code: "PACS262102",
    nameId: "Logika Informatika",
    nameEn: "Logic for Computer Science",
  });
}

test("dispatches, deduplicates, isolates, filters, and hides notifications after demotion", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run, result } = databaseRunners(db);
    await seedFixtures(db);

    const baseNow = Date.parse("2026-11-19T01:00:00Z");
    const review = await runReviewProgram(
      db,
      submitReview(
        {
          lecturerId: "afiahayati",
          courseId: "review-2026-PACS262102",
          termLabel: "2026/2027 Ganjil",
          anonymous: true,
          clarity: 2,
          support: 4,
          organization: 5,
          body: "Clear lectures and helpful feedback.",
        },
        { turnstileToken: "test-token" },
      ),
      {
        ip: "127.0.0.1",
        secret: "a".repeat(32),
        now: baseNow,
        verifyCaptcha: async () => true,
        provider: async () => "clear",
      },
    );
    expect(review.error).toBeNull();
    expect(review.data?.status).toBe("pending");

    // Duplicate dedupeKey is ignored.
    const duplicate = await run(
      dispatchNotification({
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: review.data!.reviewId,
        dedupeKey: `review.created:${review.data!.reviewId}`,
        recipients: { roles: ["admin", "maintainer"] },
      }),
    );
    expect(duplicate.deduplicated).toBe(true);
    expect(duplicate.recipientCount).toBe(0);

    const admin = { id: "admin-1", role: "admin" };
    const adminInbox = await run(inspectNotifications(admin));
    expect(adminInbox.rows).toHaveLength(1);
    expect((await run(inspectNotifications({ id: "user-1", role: "user" }))).rows).toHaveLength(0);

    // Recipient isolation blocks cross-user mutations.
    const adminNotifId = adminInbox.rows[0]!.id;
    expect(
      (await result(readNotification({ id: "user-1", role: "user" }, adminNotifId))).error,
    ).toBe("NOT_FOUND");
    expect(
      (await result(archiveUserNotification({ id: "user-1", role: "user" }, adminNotifId))).error,
    ).toBe("NOT_FOUND");

    // Read, mark-all-read, archive, and filter transitions.
    expect((await result(readNotification(admin, adminNotifId))).error).toBeNull();
    expect((await run(inspectNotifications(admin, null, "unread"))).rows).toHaveLength(0);
    expect((await result(archiveUserNotification(admin, adminNotifId))).error).toBeNull();
    const archived = await run(inspectNotifications(admin, null, "archived"));
    expect(archived.rows.map((row) => row.id)).toEqual([adminNotifId]);

    // Demoting a maintainer notifies them and hides privileged review notifications.
    await run(approveUserRole(admin, { userId: "maintainer-1", role: "user" }));
    const demoted = { id: "maintainer-1", role: "user" };
    const demotedInbox = await run(inspectNotifications(demoted));
    expect(demotedInbox.rows.map((row) => row.type)).toEqual(["user.role_updated"]);

    const reviewNotif = (
      await run(inspectNotifications({ id: "maintainer-1", role: "maintainer" }))
    ).rows.find((row) => row.type === "review.created")!;
    expect((await result(readNotification(demoted, reviewNotif.id))).error).toBe("NOT_FOUND");
    await result(readAllNotifications(demoted));
    const stillUnread = await run(
      inspectNotifications({ id: "maintainer-1", role: "maintainer" }, null, "unread"),
    );
    expect(stillUnread.rows.map((row) => row.id)).toEqual([reviewNotif.id]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

test("prunes notifications and orphaned events older than 90 days", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run } = databaseRunners(db);
    await seedFixtures(db);

    const now = Date.parse("2026-11-19T03:00:00Z");
    const dayMs = 24 * 60 * 60 * 1000;
    await run(
      dispatchNotification({
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: "old-review",
        recipients: { roles: ["admin"] },
      }),
      { now: now - 91 * dayMs },
    );
    await run(
      dispatchNotification({
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: "recent-review",
        recipients: { roles: ["admin"] },
      }),
      { now: now - 10 * dayMs },
    );

    await run(pruneOldNotifications(90), { now });
    const remainingEvents = await db.select().from(notificationEvents);
    expect(remainingEvents.map((row) => row.resourceId)).toEqual(["recent-review"]);
    expect(await db.select().from(notifications)).toHaveLength(1);
  } finally {
    await platform.dispose();
  }
}, 30_000);

test("continues a notification inbox without gaps when timestamps tie and newer rows arrive", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    const { run } = databaseRunners(db);
    await seedFixtures(db);
    const admin = { id: "admin-1", role: "admin" };
    const createdAt = new Date("2026-11-19T00:00:00Z");
    const ids = Array.from({ length: 53 }, (_, index) => `item-${String(index).padStart(2, "0")}`);
    for (const offset of [0, 10, 20, 30, 40, 50]) {
      const batch = ids.slice(offset, offset + 10);
      await db.insert(notificationEvents).values(
        batch.map((id) => ({
          id,
          type: "review.created",
          resourceType: "lecturer_review",
          resourceId: id,
          createdAt,
        })),
      );
      await db
        .insert(notifications)
        .values(batch.map((id) => ({ id, eventId: id, recipientId: admin.id, createdAt })));
    }

    const first = await run(inspectNotifications(admin));
    if (!first?.nextCursor) throw new Error("Expected a second page");
    const expectedFirstPage = [...ids].reverse().slice(0, 50);
    expect(first.rows.map(({ id }) => id)).toEqual(expectedFirstPage);

    await db.insert(notificationEvents).values({
      id: "new",
      type: "review.created",
      resourceType: "lecturer_review",
      resourceId: "new",
      createdAt,
    });
    await db.insert(notifications).values({
      id: "new",
      eventId: "new",
      recipientId: admin.id,
      createdAt: new Date(createdAt.getTime() + 1),
    });
    const second = await run(inspectNotifications(admin, first.nextCursor));
    expect(second?.rows.map(({ id }) => id)).toEqual(["item-02", "item-01", "item-00"]);
    expect(second?.nextCursor).toBeNull();
  } finally {
    await platform.dispose();
  }
});
