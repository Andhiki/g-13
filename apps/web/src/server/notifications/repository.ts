import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { Effect } from "effect";
import { reviews } from "@g13/db/schema/lecturer-reviews";
import { notificationEvents, notifications } from "@g13/db/schema/notifications";
import type { NotificationId } from "@g13/domain/notifications";
import type { ReviewId } from "@g13/domain/reviews";
import type { Actor } from "@g13/domain/users";
import { hiddenNotificationTypes } from "./audience";
import type { NotificationCursor, NotificationFilter } from "./schemas";
import { Database, sliceKeysetPage } from "../database";
import type { DrizzleDatabase } from "../database";

const NOTIFICATIONS_PAGE_SIZE = 50;

function visibleTo(viewer: Actor): SQL | undefined {
  const hidden = hiddenNotificationTypes(viewer.role);
  return and(
    eq(notifications.recipientId, viewer.id),
    hidden.length ? notInArray(notificationEvents.type, hidden) : undefined,
  );
}

// Visible notification ids for mutations, which cannot join in an UPDATE.
function visibleNotificationIds(
  db: DrizzleDatabase,
  viewer: Actor,
  notificationId?: NotificationId,
) {
  return db
    .select({ id: notifications.id })
    .from(notifications)
    .innerJoin(notificationEvents, eq(notifications.eventId, notificationEvents.id))
    .where(
      and(notificationId ? eq(notifications.id, notificationId) : undefined, visibleTo(viewer)),
    );
}

function filterCondition(viewer: Actor, filter: NotificationFilter) {
  switch (filter) {
    case "unread":
      return and(visibleTo(viewer), isNull(notifications.archivedAt), isNull(notifications.readAt));
    case "archived":
      return and(visibleTo(viewer), isNotNull(notifications.archivedAt));
    case "all":
      return and(visibleTo(viewer), isNull(notifications.archivedAt));
  }
}

export function listUserNotifications(
  viewer: Actor,
  cursor: NotificationCursor | null,
  filter: NotificationFilter,
) {
  return Database.query(async (db) => {
    const before = cursor
      ? or(
          lt(notifications.createdAt, new Date(cursor.createdAt)),
          and(
            eq(notifications.createdAt, new Date(cursor.createdAt)),
            lt(notifications.id, cursor.id),
          ),
        )
      : undefined;
    const rows = await db
      .select({
        id: notifications.id,
        type: notificationEvents.type,
        resourceType: notificationEvents.resourceType,
        resourceId: notificationEvents.resourceId,
        payload: notificationEvents.payload,
        readAt: notifications.readAt,
        archivedAt: notifications.archivedAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .innerJoin(notificationEvents, eq(notifications.eventId, notificationEvents.id))
      .where(and(filterCondition(viewer, filter), before))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(NOTIFICATIONS_PAGE_SIZE + 1);

    const { rows: page, nextCursor } = sliceKeysetPage(rows, NOTIFICATIONS_PAGE_SIZE, (last) => ({
      createdAt: last.createdAt.getTime(),
      id: last.id,
    }));
    return {
      rows: page.map((row) => ({
        ...row,
        readAt: row.readAt ? row.readAt.getTime() : null,
        archivedAt: row.archivedAt ? row.archivedAt.getTime() : null,
        createdAt: row.createdAt.getTime(),
      })),
      nextCursor,
    };
  });
}

export type NotificationItem = Effect.Success<
  ReturnType<typeof listUserNotifications>
>["rows"][number];

function updateVisibleNotification(
  viewer: Actor,
  notificationId: NotificationId,
  values: { readAt: SQL; archivedAt?: SQL },
) {
  return Database.query(async (db) => {
    const [updated] = await db
      .update(notifications)
      .set(values)
      .where(inArray(notifications.id, visibleNotificationIds(db, viewer, notificationId)))
      .returning({ id: notifications.id });
    return updated !== undefined;
  });
}

/** Keeps the first read time on a repeat. Returns false when the viewer cannot see it. */
export function markNotificationRead(viewer: Actor, notificationId: NotificationId, now: number) {
  return updateVisibleNotification(viewer, notificationId, {
    readAt: sql`coalesce(${notifications.readAt}, ${now})`,
  });
}

export function markAllNotificationsRead(viewer: Actor, now: number) {
  return Database.query(async (db) => {
    await db
      .update(notifications)
      .set({ readAt: new Date(now) })
      .where(
        and(
          isNull(notifications.archivedAt),
          isNull(notifications.readAt),
          inArray(notifications.id, visibleNotificationIds(db, viewer)),
        ),
      );
  });
}

/** Archiving also reads. Keeps the first times on a repeat; false when the viewer cannot see it. */
export function archiveNotification(viewer: Actor, notificationId: NotificationId, now: number) {
  return updateVisibleNotification(viewer, notificationId, {
    archivedAt: sql`coalesce(${notifications.archivedAt}, ${now})`,
    readAt: sql`coalesce(${notifications.readAt}, ${now})`,
  });
}

/**
 * Marks a review's notification read for every recipient once the review no longer waits in
 * Pending. Returns the statement unexecuted so moderation can batch it with its own write.
 */
export function readHandledReviewNotifications(
  db: DrizzleDatabase,
  reviewId: ReviewId,
  now: number,
) {
  const handledEvents = db
    .select({ id: notificationEvents.id })
    .from(notificationEvents)
    .innerJoin(reviews, eq(reviews.id, notificationEvents.resourceId))
    .where(
      and(
        eq(notificationEvents.resourceType, "lecturer_review"),
        eq(notificationEvents.resourceId, reviewId),
        or(ne(reviews.status, "pending"), isNotNull(reviews.deletedAt)),
      ),
    );
  return db
    .update(notifications)
    .set({ readAt: new Date(now) })
    .where(and(isNull(notifications.readAt), inArray(notifications.eventId, handledEvents)));
}
