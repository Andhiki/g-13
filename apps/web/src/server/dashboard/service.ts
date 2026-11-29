import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { canManageUsers, canModerate } from "@g13/auth";
import { Forbidden } from "../http-failure";
import {
  countModerationReviews,
  moderationStatusCondition,
  selectModerationReviews,
} from "../reviews/repository";
import { getUserCounts, listNewestPendingUsers } from "../users/repository";

type Actor = { role?: string | null };

const queuePreviewSize = 5;

const inspectAccessRequests = Effect.all(
  [listNewestPendingUsers(queuePreviewSize), getUserCounts()],
  { concurrency: "unbounded" },
).pipe(Effect.map(([rows, counts]) => ({ rows, total: counts?.pending ?? 0 })));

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
