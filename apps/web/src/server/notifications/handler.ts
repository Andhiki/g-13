import { createServerFn } from "@tanstack/react-start";
import { authenticatedMiddleware } from "../auth/middleware";
import { runAdminPage, runHandler, validateRequest } from "../runtime";
import { NotificationIdInput, NotificationsPageInput } from "./schemas";
import {
  archiveUserNotification,
  inspectNotifications,
  readAllNotifications,
  readNotification,
} from "./service";

export const loadNotifications = createServerFn({ method: "GET" })
  .middleware([authenticatedMiddleware])
  .validator(validateRequest(NotificationsPageInput))
  .handler(({ data, context: { session } }) =>
    runAdminPage(inspectNotifications(session.user, data.cursor, data.filter), session.user),
  );

export const markNotificationAsRead = createServerFn({ method: "POST" })
  .middleware([authenticatedMiddleware])
  .validator(validateRequest(NotificationIdInput))
  .handler(({ data, context: { session } }) =>
    runHandler(readNotification(session.user, data.notificationId), session.user),
  );

export const markAllNotificationsAsRead = createServerFn({ method: "POST" })
  .middleware([authenticatedMiddleware])
  .handler(({ context: { session } }) =>
    runHandler(readAllNotifications(session.user), session.user),
  );

export const archiveNotificationAction = createServerFn({ method: "POST" })
  .middleware([authenticatedMiddleware])
  .validator(validateRequest(NotificationIdInput))
  .handler(({ data, context: { session } }) =>
    runHandler(archiveUserNotification(session.user, data.notificationId), session.user),
  );
