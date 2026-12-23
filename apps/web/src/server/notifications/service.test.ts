import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { NotificationEventId, NotificationId } from "@g13/domain/notifications";
import { UserId } from "@g13/domain/users";
import { testActor } from "../actor.test-support";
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
import { archiveNotification, markNotificationRead } from "./repository";
import { getNotificationPresentation } from "./schemas";
import { countingDatabase } from "@/test/database-round-trips";

async function seedFixtures(db: ReturnType<typeof createDatabase>) {
  const now = new Date("2026-11-19T00:00:00Z");
  await db.insert(authUser).values([
    {
      id: UserId.make("admin-1"),
      name: "Admin One",
      email: "admin1@example.com",
      role: "admin",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: UserId.make("maintainer-1"),
      name: "Maintainer One",
      email: "maintainer1@example.com",
      role: "maintainer",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: UserId.make("user-1"),
      name: "New User",
      email: "user1@example.com",
      role: "user",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(lecturers).values({ id: LecturerId.make("afiahayati"), name: "Afiahayati" });
  await db.insert(courses).values({
    id: CourseId.make("review-2026-PACS262102"),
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
          lecturerId: LecturerId.make("afiahayati"),
          courseId: CourseId.make("review-2026-PACS262102"),
          termLabel: "2026/2027 Ganjil",
          anonymous: true,
          clarity: 4,
          support: 4,
          organization: 5,
          // Contact details hold the review for moderation.
          body: "Clear lectures and helpful feedback. Ask me at student@example.com.",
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

    const admin = testActor("admin-1", "admin");
    const adminInbox = await run(inspectNotifications(admin));
    expect(adminInbox.rows).toHaveLength(1);
    expect((await run(inspectNotifications(testActor("user-1", "user")))).rows).toHaveLength(0);

    // Recipient isolation blocks cross-user mutations.
    const adminNotifId = adminInbox.rows[0].id;
    expect((await result(readNotification(testActor("user-1", "user"), adminNotifId))).error).toBe(
      "NOT_FOUND",
    );
    expect(
      (await result(archiveUserNotification(testActor("user-1", "user"), adminNotifId))).error,
    ).toBe("NOT_FOUND");

    // Read, mark-all-read, archive, and filter transitions.
    expect((await result(readNotification(admin, adminNotifId))).error).toBeNull();
    expect((await run(inspectNotifications(admin, null, "unread"))).rows).toHaveLength(0);
    expect((await result(archiveUserNotification(admin, adminNotifId))).error).toBeNull();
    const archived = await run(inspectNotifications(admin, null, "archived"));
    expect(archived.rows.map((row) => row.id)).toEqual([adminNotifId]);

    // Demoting a maintainer notifies them and hides privileged review notifications.
    await run(approveUserRole(admin, { userId: UserId.make("maintainer-1"), role: "user" }));
    const demoted = testActor("maintainer-1", "user");
    const demotedInbox = await run(inspectNotifications(demoted));
    expect(demotedInbox.rows.map((row) => row.type)).toEqual(["user.role_updated"]);
    // They cannot open user management, so the notification offers no link there.
    expect(demotedInbox.rows.map((row) => getNotificationPresentation(row).linkTarget)).toEqual([
      null,
    ]);

    const reviewNotif = (
      await run(inspectNotifications(testActor("maintainer-1", "maintainer")))
    ).rows.find((row) => row.type === "review.created")!;
    expect((await result(readNotification(demoted, reviewNotif.id))).error).toBe("NOT_FOUND");
    await result(readAllNotifications(demoted));
    const stillUnread = await run(
      inspectNotifications(testActor("maintainer-1", "maintainer"), null, "unread"),
    );
    expect(stillUnread.rows.map((row) => row.id)).toEqual([reviewNotif.id]);
  } finally {
    await platform.dispose();
  }
}, 30_000);

test("reads and archives in one round trip each, keeping the first timestamps", async () => {
  const platform = await createTestPlatformProxy();
  try {
    const { client, stats } = countingDatabase(platform.env.DB);
    const db = createDatabase(client);
    const { run } = databaseRunners(db);
    await seedFixtures(db);
    await run(
      dispatchNotification({
        type: "review.created",
        resourceType: "lecturer_review",
        resourceId: "review-1",
        recipients: { roles: ["admin"] },
      }),
    );
    const admin = testActor("admin-1", "admin");
    const [created] = (await run(inspectNotifications(admin))).rows;
    if (!created) throw new Error("The admin received no notification.");
    const { id } = created;

    stats.roundTrips = 0;
    expect(await run(markNotificationRead(admin, id, 1000))).toBe(true);
    expect(await run(archiveNotification(admin, id, 2000))).toBe(true);
    expect(stats.roundTrips).toBe(2);

    expect(await run(markNotificationRead(admin, id, 3000))).toBe(true);
    expect(await run(archiveNotification(admin, id, 3000))).toBe(true);
    const archived = (await run(inspectNotifications(admin, null, "archived"))).rows;
    expect(archived).toMatchObject([{ id, readAt: 1000, archivedAt: 2000 }]);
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
    const admin = testActor("admin-1", "admin");
    const createdAt = new Date("2026-11-19T00:00:00Z");
    const ids = Array.from({ length: 53 }, (_, index) => `item-${String(index).padStart(2, "0")}`);
    for (const offset of [0, 10, 20, 30, 40, 50]) {
      const batch = ids.slice(offset, offset + 10);
      await db.insert(notificationEvents).values(
        batch.map((id) => ({
          id: NotificationEventId.make(id),
          type: "review.created",
          resourceType: "lecturer_review",
          resourceId: id,
          createdAt,
        })),
      );
      await db.insert(notifications).values(
        batch.map((id) => ({
          id: NotificationId.make(id),
          eventId: NotificationEventId.make(id),
          recipientId: admin.id,
          createdAt,
        })),
      );
    }

    const first = await run(inspectNotifications(admin));
    if (!first?.nextCursor) throw new Error("Expected a second page");
    const expectedFirstPage = [...ids]
      .reverse()
      .slice(0, 50)
      .map((id) => NotificationId.make(id));
    expect(first.rows.map(({ id }) => id)).toEqual(expectedFirstPage);

    await db.insert(notificationEvents).values({
      id: NotificationEventId.make("new"),
      type: "review.created",
      resourceType: "lecturer_review",
      resourceId: "new",
      createdAt,
    });
    await db.insert(notifications).values({
      id: NotificationId.make("new"),
      eventId: NotificationEventId.make("new"),
      recipientId: admin.id,
      createdAt: new Date(createdAt.getTime() + 1),
    });
    const second = await run(inspectNotifications(admin, first.nextCursor));
    expect(second?.rows.map(({ id }) => id)).toEqual([
      NotificationId.make("item-02"),
      NotificationId.make("item-01"),
      NotificationId.make("item-00"),
    ]);
    expect(second?.nextCursor).toBeNull();
  } finally {
    await platform.dispose();
  }
});
