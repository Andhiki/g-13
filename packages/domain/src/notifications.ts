import { Schema } from "effect";
import { IdString } from "./id";
import { UserId } from "./users";

export const NotificationEventId = IdString.pipe(Schema.brand("NotificationEventId"));
export type NotificationEventId = typeof NotificationEventId.Type;

export const NotificationId = IdString.pipe(Schema.brand("NotificationId"));
export type NotificationId = typeof NotificationId.Type;

export const NotificationPayload = Schema.Record(
  Schema.String,
  Schema.Union([Schema.String, Schema.Finite, Schema.Boolean, Schema.Null]),
);
export type NotificationPayload = typeof NotificationPayload.Type;

export const NotificationEvent = Schema.Struct({
  id: NotificationEventId,
  type: Schema.String,
  resourceType: Schema.String,
  resourceId: Schema.String,
  actorId: Schema.NullOr(UserId),
  payload: NotificationPayload,
  dedupeKey: Schema.NullOr(Schema.String),
  createdAt: Schema.Date,
});
export type NotificationEvent = typeof NotificationEvent.Type;

export const Notification = Schema.Struct({
  id: NotificationId,
  eventId: NotificationEventId,
  recipientId: UserId,
  readAt: Schema.NullOr(Schema.Date),
  archivedAt: Schema.NullOr(Schema.Date),
  createdAt: Schema.Date,
});
export type Notification = typeof Notification.Type;
