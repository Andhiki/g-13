import { Clock, Effect } from "effect";
import type { NotificationViewer } from "./audience";
import { NotificationNotFound } from "./errors";
import {
  archiveNotification,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./repository";
import type { NotificationCursor, NotificationFilter } from "./schemas";

export const inspectNotifications = (
  viewer: NotificationViewer,
  cursor: NotificationCursor | null = null,
  filter: NotificationFilter = "all",
) => listUserNotifications(viewer, cursor, filter);

export const readNotification = Effect.fn("readNotification")(function* (
  viewer: NotificationViewer,
  notificationId: string,
) {
  const now = yield* Clock.currentTimeMillis;
  if (!(yield* markNotificationRead(viewer, notificationId, now))) {
    return yield* new NotificationNotFound();
  }
  return { notificationId };
});

export const readAllNotifications = Effect.fn("readAllNotifications")(function* (
  viewer: NotificationViewer,
) {
  yield* markAllNotificationsRead(viewer, yield* Clock.currentTimeMillis);
  return { ok: true as const };
});

export const archiveUserNotification = Effect.fn("archiveUserNotification")(function* (
  viewer: NotificationViewer,
  notificationId: string,
) {
  const now = yield* Clock.currentTimeMillis;
  if (!(yield* archiveNotification(viewer, notificationId, now))) {
    return yield* new NotificationNotFound();
  }
  return { notificationId };
});
