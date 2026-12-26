import { Clock, Context, Effect, Layer } from "effect";
import { consumeRateLimit } from "@g13/db/rate-limit";
import { reviewSubmissionLimits } from "@g13/db/schema/lecturer-reviews";
import { Database } from "../database";
import type { DrizzleDatabase } from "../database";
import { ReviewRateLimited } from "./errors";
import { reviewRateLimitIp } from "./rate-limit-ip";

const REVIEW_RATE_LIMIT_WINDOW_MS = 3_600_000;

/** When the current hourly rate-limit window ends. */
function reviewRateLimitResetAt(now: number): number {
  return (Math.floor(now / REVIEW_RATE_LIMIT_WINDOW_MS) + 1) * REVIEW_RATE_LIMIT_WINDOW_MS;
}

const ACTION_LIMITS = {
  submission: { ipPrefix: "submission:ip", perBrowser: 3, perIp: 20, perIpWithoutBrowser: 3 },
  like: { ipPrefix: "like", perBrowser: 60, perIp: 300, perIpWithoutBrowser: 60 },
} as const;

type ReviewRateLimitAction = keyof typeof ACTION_LIMITS;
type ReviewRateLimitBucket = `${ReviewRateLimitAction}:${"browser" | "ip" | "ip_no_browser"}`;
type ReviewRateLimitResult =
  { readonly allowed: true } | { readonly allowed: false; readonly bucket: ReviewRateLimitBucket };

export async function allowReviewAction(
  db: DrizzleDatabase,
  context: { ip: string; browserId?: string | null; secret: string; now: number },
  action: ReviewRateLimitAction,
): Promise<ReviewRateLimitResult> {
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
  if (!browserId) {
    return (await consume(ipIdentity, limits.perIpWithoutBrowser))
      ? { allowed: true }
      : { allowed: false, bucket: `${action}:ip_no_browser` };
  }
  if (
    !(await consume(`${action}:browser:${window}:${browserId.toLowerCase()}`, limits.perBrowser))
  ) {
    return { allowed: false, bucket: `${action}:browser` };
  }
  return (await consume(ipIdentity, limits.perIp))
    ? { allowed: true }
    : { allowed: false, bucket: `${action}:ip` };
}

export type ReviewRequester = { ip: string; browserId?: string | null };

/** Consumes one unit of the requester's hourly allowance, failing and logging the bucket when it is used up. */
export class ReviewRateLimit extends Context.Service<
  ReviewRateLimit,
  {
    consume(
      requester: ReviewRequester,
      action: ReviewRateLimitAction,
    ): Effect.Effect<void, ReviewRateLimited>;
  }
>()("g13/reviews/ReviewRateLimit") {
  static readonly layer = (secret: () => string) =>
    Layer.effect(
      ReviewRateLimit,
      Effect.gen(function* () {
        const database = yield* Database;
        return ReviewRateLimit.of({
          consume: Effect.fnUntraced(function* (requester, action) {
            const now = yield* Clock.currentTimeMillis;
            const result = yield* database.query((db) =>
              allowReviewAction(db, { ...requester, secret: secret(), now }, action),
            );
            if (result.allowed) return;
            const resetAt = reviewRateLimitResetAt(now);
            console.warn({ action, bucket: result.bucket, resetAt });
            return yield* new ReviewRateLimited({ resetAt });
          }),
        });
      }),
    );
}
