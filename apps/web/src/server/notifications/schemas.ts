import { Effect, Schema } from "effect";
import { NotificationId } from "@g13/domain/notifications";
import type { NotificationPayload } from "@g13/domain/notifications";

export const notificationFilters = ["all", "unread", "archived"] as const;
export type NotificationFilter = (typeof notificationFilters)[number];

const NotificationCursor = Schema.Struct({
  createdAt: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 8_640_000_000_000_000 })),
  id: NotificationId,
});
export type NotificationCursor = typeof NotificationCursor.Type;

export const NotificationsPageInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    cursor: Schema.NullOr(NotificationCursor).pipe(
      Schema.withDecodingDefault(Effect.succeed(null)),
    ),
    filter: Schema.Literals(notificationFilters).pipe(
      Schema.withDecodingDefault(Effect.succeed("all" as const)),
    ),
  }),
);
export type NotificationsPageInput = typeof NotificationsPageInput.Type;

export const NotificationIdInput = Schema.toStandardSchemaV1(
  Schema.Struct({
    notificationId: NotificationId,
  }),
);
export type NotificationIdInput = typeof NotificationIdInput.Type;

export type NotificationLinkTarget =
  | { to: "/dashboard/lecturer-reviews"; search?: { review?: string } }
  | { to: "/dashboard/users"; search?: undefined }
  | null;

function resolveNotificationLink(resourceType: string, resourceId: string): NotificationLinkTarget {
  switch (resourceType) {
    case "lecturer_review":
      return { to: "/dashboard/lecturer-reviews", search: { review: resourceId } };
    case "user":
      return { to: "/dashboard/users" };
    default:
      return null;
  }
}

export function getNotificationPresentation(item: {
  type: string;
  payload: NotificationPayload;
  resourceType: string;
  resourceId: string;
}) {
  const isKnown =
    item.type === "review.created" ||
    item.type === "user.pending_approval" ||
    item.type === "user.role_updated";
  return {
    titleKey: isKnown ? `event.${item.type}.title` : "event.unknown.title",
    bodyKey: isKnown ? `event.${item.type}.body` : "event.unknown.body",
    interpolation: {
      ...item.payload,
      resourceType: item.resourceType,
      resourceId: item.resourceId,
    },
    // Only the account it is about receives a role change, and user management is for admins.
    linkTarget:
      item.type === "user.role_updated"
        ? null
        : resolveNotificationLink(item.resourceType, item.resourceId),
  };
}
