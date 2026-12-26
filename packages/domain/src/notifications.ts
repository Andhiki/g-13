import { Schema } from "effect";
import { IdString } from "./id";

export const NotificationEventId = IdString.pipe(Schema.brand("NotificationEventId"));
export type NotificationEventId = typeof NotificationEventId.Type;

export const NotificationId = IdString.pipe(Schema.brand("NotificationId"));
export type NotificationId = typeof NotificationId.Type;

export const NotificationPayload = Schema.Record(
  Schema.String,
  Schema.Union([Schema.String, Schema.Finite, Schema.Boolean, Schema.Null]),
);
export type NotificationPayload = typeof NotificationPayload.Type;
