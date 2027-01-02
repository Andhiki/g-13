import { and, eq, inArray, lt, notExists } from "drizzle-orm";
import { Cause, Clock, Effect } from "effect";
import { NotificationEventId, NotificationId } from "@g13/domain/notifications";
import type { NotificationPayload } from "@g13/domain/notifications";
import type { UserId, UserRole } from "@g13/domain/users";
import { authUser } from "@g13/db/schema/auth";
import { notificationEvents, notifications } from "@g13/db/schema/notifications";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { logDependencyFailure } from "../dependency-failure";

type NotificationRecipients = {
  userIds?: readonly UserId[];
  roles?: readonly UserRole[];
  excludeUserIds?: readonly UserId[];
};

export type DispatchNotificationInput = {
  type: string;
  resourceType: string;
  resourceId: string;
  payload?: NotificationPayload;
  actorId?: UserId | null;
  dedupeKey?: string | null;
  recipients: NotificationRecipients;
};

async function resolveRecipientIds(
  db: DrizzleDatabase,
  recipients: NotificationRecipients,
): Promise<UserId[]> {
  const excluded = new Set(recipients.excludeUserIds ?? []);
  const ids = new Set<UserId>();

  for (const id of recipients.userIds ?? []) {
    if (id && !excluded.has(id)) ids.add(id);
  }

  if (recipients.roles && recipients.roles.length > 0) {
    const matched = await db
      .select({ id: authUser.id })
      .from(authUser)
      .where(inArray(authUser.role, [...recipients.roles]));
    for (const row of matched) {
      if (!excluded.has(row.id)) ids.add(row.id);
    }
  }

  return [...ids];
}

async function insertNotification(
  db: DrizzleDatabase,
  input: DispatchNotificationInput,
  now: number,
): Promise<void> {
  if (input.dedupeKey) {
    const [existing] = await db
      .select({ id: notificationEvents.id })
      .from(notificationEvents)
      .where(eq(notificationEvents.dedupeKey, input.dedupeKey))
      .limit(1);
    if (existing) return;
  }

  const recipientIds = await resolveRecipientIds(db, input.recipients);
  if (recipientIds.length === 0) return;

  const eventId = NotificationEventId.make(crypto.randomUUID());
  const createdAt = new Date(now);
  const eventInsert = db
    .insert(notificationEvents)
    .values({
      id: eventId,
      type: input.type,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      actorId: input.actorId ?? null,
      payload: input.payload ?? {},
      dedupeKey: input.dedupeKey ?? null,
      createdAt,
    })
    .onConflictDoNothing();

  const notificationInserts = recipientIds.map((recipientId) =>
    db
      .insert(notifications)
      .values({
        id: NotificationId.make(crypto.randomUUID()),
        eventId,
        recipientId,
        createdAt,
      })
      .onConflictDoNothing(),
  );

  await db.batch([eventInsert, ...notificationInserts]);
}

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

/** Records an event and one notification per recipient; a repeated `dedupeKey` is a no-op. */
export const dispatchNotification = Effect.fn("dispatchNotification")(function* (
  input: DispatchNotificationInput,
) {
  const now = yield* Clock.currentTimeMillis;
  return yield* Database.query((db) => insertNotification(db, input, now));
});

/**
 * Dispatches a notification beside work that must succeed without it. A failure
 * is logged and dropped.
 */
export const dispatchOptionalNotification = (input: DispatchNotificationInput) =>
  dispatchNotification(input).pipe(
    Effect.catchCause((cause) =>
      Effect.sync(() =>
        logDependencyFailure({ dependency: "notifications", reason: failureReason(cause) }),
      ),
    ),
  );

// A failed query's own message can list its parameters, which hold names and emails; its cause does not.
function failureReason(cause: Cause.Cause<never>): string {
  const error = Cause.squash(cause);
  if (!(error instanceof Error)) return "unknown_error";
  return error.cause instanceof Error ? error.cause.message : error.name;
}

export const pruneOldNotifications = Effect.fn("pruneOldNotifications")(function* () {
  const cutoff = new Date((yield* Clock.currentTimeMillis) - RETENTION_MS);
  yield* Database.query((db) => deleteNotificationsBefore(db, cutoff));
});

async function deleteNotificationsBefore(db: DrizzleDatabase, cutoff: Date) {
  await db.batch([
    db.delete(notifications).where(lt(notifications.createdAt, cutoff)),
    db
      .delete(notificationEvents)
      .where(
        and(
          lt(notificationEvents.createdAt, cutoff),
          notExists(
            db
              .select({ id: notifications.id })
              .from(notifications)
              .where(eq(notifications.eventId, notificationEvents.id)),
          ),
        ),
      ),
  ]);
}
