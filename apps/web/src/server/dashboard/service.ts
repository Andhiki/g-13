import { asc, sql } from "drizzle-orm";
import { Effect } from "effect";
import { canManageUsers, canModerate } from "@g13/auth";
import { Forbidden } from "../http-failure";
import { Database } from "../database";
import {
  countModerationReviews,
  moderationStatusCondition,
  selectModerationReviews,
} from "../reviews/repository";
import { countPendingUsers, listNewestPendingUsers } from "../users/repository";

type Actor = { role?: string | null };

const queuePreviewSize = 5;

/** The preview and its size, in one round trip. */
const inspectAccessRequests = Database.query(async (db) => {
  const [rows, countRows] = await db.batch([
    listNewestPendingUsers(db, queuePreviewSize),
    countPendingUsers(db),
  ]);
  return { rows, total: countRows[0]?.total ?? 0 };
});

/** The queue preview and its size, in one round trip. */
const inspectPendingQueue = Database.query(async (db) => {
  const pending = moderationStatusCondition("pending");
  const [rows, countRows] = await db.batch([
    selectModerationReviews(db, pending, { limit: queuePreviewSize, offset: 0 }, asc),
    countModerationReviews(db, { total: sql<number>`count(*)` }, pending),
  ]);
  return { rows, total: countRows[0]?.total ?? 0 };
});

export const inspectDashboardHome = Effect.fn("inspectDashboardHome")(function* (actor: Actor) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const [pendingReviews, accessRequests] = yield* Effect.all(
    [
      inspectPendingQueue,
      canManageUsers(actor.role) ? inspectAccessRequests : Effect.succeed(null),
    ],
    { concurrency: "unbounded" },
  );
  return { pendingReviews, accessRequests };
});
