import { Clock, Context, Effect, Layer } from "effect";
import { consumeRateLimit } from "@g13/db/rate-limit";
import { reviewSubmissionLimits } from "@g13/db/schema/lecturer-reviews";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { reviewRateLimitIp } from "./rate-limit-ip";

const REVIEW_RATE_LIMIT_WINDOW_MS = 3_600_000;

/** When the current hourly rate-limit window ends. */
export function reviewRateLimitResetAt(now: number): number {
  return (Math.floor(now / REVIEW_RATE_LIMIT_WINDOW_MS) + 1) * REVIEW_RATE_LIMIT_WINDOW_MS;
}

const ACTION_LIMITS = {
  submission: { ipPrefix: "submission:ip", perBrowser: 3, perIp: 20, perIpWithoutBrowser: 3 },
  like: { ipPrefix: "like", perBrowser: 60, perIp: 300, perIpWithoutBrowser: 60 },
} as const;

type ReviewRateLimitAction = keyof typeof ACTION_LIMITS;

export async function allowReviewAction(
  db: DrizzleDatabase,
  context: { ip: string; browserId?: string | null; secret: string; now: number },
  action: ReviewRateLimitAction,
): Promise<boolean> {
  const { now, secret, browserId } = context;
  const window = Math.floor(now / REVIEW_RATE_LIMIT_WINDOW_MS);
  const limits = ACTION_LIMITS[action];
  const consume = (identity: string, limit: number) =>
    consumeRateLimit(db, reviewSubmissionLimits, {
      secret,
      identity,
      limit,
      now,
      expiresAt: reviewRateLimitResetAt(now),
    });
  const ipIdentity = `${limits.ipPrefix}:${window}:${reviewRateLimitIp(context.ip)}`;
  if (!browserId) return consume(ipIdentity, limits.perIpWithoutBrowser);
  if (
    !(await consume(`${action}:browser:${window}:${browserId.toLowerCase()}`, limits.perBrowser))
  ) {
    return false;
  }
  return consume(ipIdentity, limits.perIp);
}

export type ReviewRequester = { ip: string; browserId?: string | null };

/** Consumes one unit of the requester's hourly allowance; false when it is used up. */
export class ReviewRateLimit extends Context.Service<
  ReviewRateLimit,
  { allow(requester: ReviewRequester, action: ReviewRateLimitAction): Effect.Effect<boolean> }
>()("g13/reviews/ReviewRateLimit") {
  static readonly layer = (secret: () => string) =>
    Layer.effect(
      ReviewRateLimit,
      Effect.gen(function* () {
        const database = yield* Database;
        return ReviewRateLimit.of({
          allow: (requester, action) =>
            Clock.currentTimeMillis.pipe(
              Effect.flatMap((now) =>
                database.query((db) =>
                  allowReviewAction(db, { ...requester, secret: secret(), now }, action),
                ),
              ),
            ),
        });
      }),
    );
}
