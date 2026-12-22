import { and, desc, eq, inArray, isNotNull, isNull, lt, notInArray, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { notificationEvents, notifications } from "@g13/db/schema/notifications";
import type {
  NotificationEventId,
  NotificationId,
  NotificationPayload,
} from "@g13/domain/notifications";
import type { Actor, UserId } from "@g13/domain/users";
import { hiddenNotificationTypes } from "./audience";
import type { NotificationCursor, NotificationFilter } from "./schemas";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";

const NOTIFICATIONS_PAGE_SIZE = 50;

export type NotificationItem = {
  id: NotificationId;
  eventId: NotificationEventId;
  type: string;
  resourceType: string;
  resourceId: string;
  actorId: UserId | null;
  payload: NotificationPayload;
  readAt: number | null;
  archivedAt: number | null;
  createdAt: number;
};

function visibleTo(viewer: Actor): SQL | undefined {
  const hidden = hiddenNotificationTypes(viewer.role);
  return and(
    eq(notifications.recipientId, viewer.id),
    hidden.length ? notInArray(notificationEvents.type, hidden) : undefined,
  );
}

// Visible notification ids for single-row mutations, which cannot join in an UPDATE.
function visibleNotificationIds(db: DrizzleDatabase, viewer: Actor) {
  return db
    .select({ id: notifications.id })
    .from(notifications)
    .innerJoin(notificationEvents, eq(notifications.eventId, notificationEvents.id))
    .where(visibleTo(viewer));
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
        eventId: notifications.eventId,
        type: notificationEvents.type,
        resourceType: notificationEvents.resourceType,
        resourceId: notificationEvents.resourceId,
        actorId: notificationEvents.actorId,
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

    const page = rows.slice(0, NOTIFICATIONS_PAGE_SIZE).map((row) => ({
      ...row,
      payload: row.payload ?? {},
      readAt: row.readAt ? row.readAt.getTime() : null,
      archivedAt: row.archivedAt ? row.archivedAt.getTime() : null,
      createdAt: row.createdAt.getTime(),
    }));
    const last = page.at(-1);
    return {
      rows: page,
      nextCursor:
        last && rows.length > page.length ? { createdAt: last.createdAt, id: last.id } : null,
    };
  });
}

export function markNotificationRead(viewer: Actor, notificationId: NotificationId, now: number) {
  return Database.query(async (db) => {
    const [existing] = await db
      .select({ id: notifications.id, readAt: notifications.readAt })
      .from(notifications)
      .innerJoin(notificationEvents, eq(notifications.eventId, notificationEvents.id))
      .where(and(eq(notifications.id, notificationId), visibleTo(viewer)))
      .limit(1);

    if (!existing) return false;
    if (existing.readAt !== null) return true;

    await db
      .update(notifications)
      .set({ readAt: new Date(now) })
      .where(and(eq(notifications.id, notificationId), eq(notifications.recipientId, viewer.id)));
    return true;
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

export function archiveNotification(viewer: Actor, notificationId: NotificationId, now: number) {
  return Database.query(async (db) => {
    const [existing] = await db
      .select({
        id: notifications.id,
        readAt: notifications.readAt,
        archivedAt: notifications.archivedAt,
      })
      .from(notifications)
      .innerJoin(notificationEvents, eq(notifications.eventId, notificationEvents.id))
      .where(and(eq(notifications.id, notificationId), visibleTo(viewer)))
      .limit(1);

    if (!existing) return false;
    if (existing.archivedAt !== null) return true;

    const timestamp = new Date(now);
    await db
      .update(notifications)
      .set({
        archivedAt: timestamp,
        readAt: existing.readAt ?? timestamp,
      })
      .where(and(eq(notifications.id, notificationId), eq(notifications.recipientId, viewer.id)));
    return true;
  });
}
