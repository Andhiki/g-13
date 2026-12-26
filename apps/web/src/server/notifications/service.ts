import type { NotificationId } from "@g13/domain/notifications";
import type { Actor } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import type { Database } from "../database";
import { NotificationNotFound } from "./errors";
import {
  archiveNotification,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./repository";
import type { NotificationCursor, NotificationFilter } from "./schemas";

export const inspectNotifications = (
  viewer: Actor,
  cursor: NotificationCursor | null = null,
  filter: NotificationFilter = "all",
) => listUserNotifications(viewer, cursor, filter);

const updateNotification = Effect.fn("updateNotification")(function* (
  viewer: Actor,
  notificationId: NotificationId,
  write: (
    viewer: Actor,
    notificationId: NotificationId,
    now: number,
  ) => Effect.Effect<boolean, never, Database>,
) {
  yield* Effect.annotateCurrentSpan("notification.id", notificationId);
  if (!(yield* write(viewer, notificationId, yield* Clock.currentTimeMillis))) {
    return yield* new NotificationNotFound();
  }
  return { notificationId };
});

export const readNotification = Effect.fn("readNotification")(function* (
  viewer: Actor,
  notificationId: NotificationId,
) {
  return yield* updateNotification(viewer, notificationId, markNotificationRead);
});

export const readAllNotifications = Effect.fn("readAllNotifications")(function* (viewer: Actor) {
  yield* markAllNotificationsRead(viewer, yield* Clock.currentTimeMillis);
  return { ok: true as const };
});

export const archiveUserNotification = Effect.fn("archiveUserNotification")(function* (
  viewer: Actor,
  notificationId: NotificationId,
) {
  return yield* updateNotification(viewer, notificationId, archiveNotification);
});
