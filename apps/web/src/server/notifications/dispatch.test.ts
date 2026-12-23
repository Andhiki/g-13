import { expect, test } from "bun:test";
import { createDatabase } from "@g13/db/client";
import { authUser } from "@g13/db/schema/auth";
import { courses } from "@g13/db/schema/courses";
import { lecturers } from "@g13/db/schema/lecturers";
import { notificationEvents, notifications } from "@g13/db/schema/notifications";
import { CourseId } from "@g13/domain/courses";
import { LecturerId } from "@g13/domain/lecturers";
import { UserId } from "@g13/domain/users";
import type { UserRole } from "@g13/domain/users";
import type { Language } from "@g13/i18n";
import { loadMessages } from "@g13/i18n/messages";
import { createI18n } from "@/i18n";
import { createTestPlatformProxy } from "@/test/database";
import { testActor } from "../actor.test-support";
import { databaseRunners } from "../database.test-support";
import { runReviewProgram } from "../reviews/review.test-support";
import { submitReview } from "../reviews/submission.service";
import { approveUserRole } from "../users/service";
import { dispatchNotification } from "./dispatch";
import type { DispatchNotificationInput } from "./dispatch";
import { getNotificationPresentation } from "./schemas";
import { inspectNotifications } from "./service";

const id = UserId.make;
const members = {
  admin: "admin",
  "second-admin": "admin",
  maintainer: "maintainer",
  user: "user",
} satisfies Record<string, UserRole>;

async function withMembers(
  use: (
    db: ReturnType<typeof createDatabase>,
    runners: ReturnType<typeof databaseRunners>,
  ) => Promise<void>,
) {
  const platform = await createTestPlatformProxy();
  try {
    const db = createDatabase(platform.env.DB);
    await db.insert(authUser).values(
      Object.entries(members).map(([name, role]) => ({
        id: id(name),
        name,
        email: `${name}@example.test`,
        role,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      })),
    );
    await use(db, databaseRunners(db));
  } finally {
    await platform.dispose();
  }
}

test("an event reaches each chosen member once, never the excluded one", async () => {
  await withMembers(async (db, { run }) => {
    const event = (recipients: DispatchNotificationInput["recipients"], resourceId: string) =>
      run(
        dispatchNotification({
          type: "review.created",
          resourceType: "test",
          resourceId,
          recipients,
        }),
      );
    const receivers = async () =>
      (await db.select({ recipientId: notifications.recipientId }).from(notifications))
        .map((row) => row.recipientId)
        .sort();

    // Named and matched by role: still one notification.
    const sent = await event(
      {
        userIds: [id("admin"), id("user")],
        roles: ["admin"],
        excludeUserIds: [id("second-admin")],
      },
      "first",
    );
    expect(sent.recipientCount).toBe(2);
    expect(await receivers()).toEqual([id("admin"), id("user")]);

    // Nobody left to tell: nothing is stored.
    const empty = await event({ userIds: [id("user")], excludeUserIds: [id("user")] }, "second");
    expect(empty).toEqual({ eventId: null, recipientCount: 0, deduplicated: false });
    expect(await db.select().from(notificationEvents)).toHaveLength(1);
  });
}, 30_000);

test("only admins see that an account waits for approval", async () => {
  await withMembers(async (_db, { run }) => {
    await run(
      dispatchNotification({
        type: "user.pending_approval",
        resourceType: "user",
        resourceId: "user",
        payload: { userName: "Alya", userEmail: "alya@example.test" },
        // A former admin keeps the row that was sent to them.
        recipients: { userIds: [id("admin"), id("maintainer")] },
      }),
    );
    const inbox = async (name: keyof typeof members) =>
      (await run(inspectNotifications(testActor(name, members[name])))).rows.map((row) => row.type);
    expect(await inbox("admin")).toEqual(["user.pending_approval"]);
    expect(await inbox("maintainer")).toEqual([]);
  });
}, 30_000);

test("stored notifications read with their real details in both languages", async () => {
  await withMembers(async (db, { run }) => {
    const lecturerId = LecturerId.make("afiahayati");
    const courseId = CourseId.make("PACS262102");
    await db.insert(lecturers).values({ id: lecturerId, name: "Afiahayati" });
    await db
      .insert(courses)
      .values({ id: courseId, code: "PACS262102", nameId: "Logika", nameEn: "Logic" });
    const held = await runReviewProgram(
      db,
      submitReview(
        {
          lecturerId,
          courseId,
          termLabel: "2026/2027 Ganjil",
          anonymous: false,
          authorName: "Bima",
          clarity: 4,
          support: 4,
          organization: 5,
          body: "Clear lectures and helpful feedback.",
        },
        { turnstileToken: "test-token" },
      ),
      { ip: "127.0.0.1", contextualProvider: async () => "contextual" },
    );
    await run(
      approveUserRole(testActor("admin", "admin"), { userId: id("user"), role: "maintainer" }),
    );
    const [review] = (await run(inspectNotifications(testActor("admin", "admin")))).rows;
    const [role] = (await run(inspectNotifications(testActor("user", "maintainer")))).rows;
    if (!review || !role) throw new Error("Expected both notifications to be stored");

    const read = async (language: Language, item: typeof review) => {
      const messages = await loadMessages(language, "notifications");
      const i18n = createI18n({ language, namespace: "notifications", messages, common: {} });
      const { titleKey, bodyKey, interpolation } = getNotificationPresentation(item);
      const text = (key: string) =>
        i18n.t(key, { ...interpolation, ns: "notifications", keySeparator: false });
      return { title: text(titleKey), body: text(bodyKey) };
    };
    for (const language of ["id", "en"] as const) {
      const { title, body } = await read(language, review);
      expect(title).not.toStartWith("event.");
      for (const detail of ["Bima", "Afiahayati", "PACS262102", "2026/2027 Ganjil"]) {
        expect(body).toContain(detail);
      }
      expect((await read(language, role)).body).toContain("maintainer");
    }
    // Opening it lands on the review it is about.
    expect(getNotificationPresentation(review).linkTarget).toEqual({
      to: "/dashboard/lecturer-reviews",
      search: { review: held.data?.reviewId },
    });
  });
}, 30_000);
