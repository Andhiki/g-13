import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { canManageUsers, canModerate } from "@g13/auth";
import { Database } from "../database";
import { Forbidden } from "../http-failure";
import {
  countModerationReviews,
  moderationStatusCondition,
  selectModerationReviews,
} from "../reviews/repository";
import { getUserCounts, listNewestPendingUsers } from "../users/repository";

type Actor = { role?: string | null };

const queuePreviewSize = 5;

// The users repository moves to Effect with its feature; until then it runs through Database.query.
const inspectAccessRequests = Database.query(async (db) => {
  const [rows, counts] = await Promise.all([
    listNewestPendingUsers(db, queuePreviewSize),
    getUserCounts(db),
  ]);
  return { rows, total: counts?.pending ?? 0 };
});

export const inspectDashboardHome = Effect.fn("inspectDashboardHome")(function* (actor: Actor) {
  if (!canModerate(actor.role)) return yield* new Forbidden();
  const pending = moderationStatusCondition("pending");
  const [reviews, reviewCount, accessRequests] = yield* Effect.all(
    [
      selectModerationReviews(pending, { limit: queuePreviewSize, offset: 0 }),
      countModerationReviews({ total: sql<number>`count(*)` }, pending),
      canManageUsers(actor.role) ? inspectAccessRequests : Effect.succeed(null),
    ],
    { concurrency: "unbounded" },
  );
  return {
    pendingReviews: { rows: reviews, total: reviewCount?.total ?? 0 },
    accessRequests,
  };
});
