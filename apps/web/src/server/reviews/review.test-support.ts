import { Cause, Clock, Effect, Exit, Layer } from "effect";
import type { createDatabase } from "@g13/db/client";
import { Database } from "../database";
import { failureResponse, type HttpFailure } from "../http-failure";
import { ClientIp } from "../request-identity";
import { ReviewRateLimit } from "./rate-limit";
import { ReviewScreening, type ReviewModerationProvider } from "./screening";
import { Captcha } from "./turnstile";

type ReviewServices = Database | ClientIp | Captcha | ReviewScreening | ReviewRateLimit;

export type ReviewTestContext = {
  ip?: string | null;
  secret?: string;
  /** Fixes the clock; the system clock otherwise. */
  now?: number;
  verifyCaptcha?: () => Promise<boolean>;
  provider?: ReviewModerationProvider;
};

/** A program's data, or the `{ code, ...details }` failure the client would receive. */
export type ReviewTestResult<A> =
  { data: A; error: null } | ({ data: null; error: string } & Record<string, unknown>);

function fixedClock(now: number): Clock.Clock {
  return {
    currentTimeMillisUnsafe: () => now,
    currentTimeMillis: Effect.succeed(now),
    currentTimeNanosUnsafe: () => BigInt(now) * 1_000_000n,
    currentTimeNanos: Effect.succeed(BigInt(now) * 1_000_000n),
    monotonicTimeNanosUnsafe: () => BigInt(now) * 1_000_000n,
    monotonicTimeNanos: Effect.succeed(BigInt(now) * 1_000_000n),
    sleep: () => Effect.void,
  };
}

/**
 * Runs a review program against a real database with test doubles for the
 * captcha and moderation provider. Defects throw, so tests fail loudly.
 */
export async function runReviewProgram<A, E extends HttpFailure>(
  db: ReturnType<typeof createDatabase>,
  program: Effect.Effect<A, E, ReviewServices>,
  context: ReviewTestContext = {},
): Promise<ReviewTestResult<A>> {
  const { verifyCaptcha = async () => true, provider = async () => "clear" } = context;
  const layer = Layer.mergeAll(
    Captcha.layer(() => verifyCaptcha()),
    ReviewScreening.layer(() => provider),
    ReviewRateLimit.layer(() => context.secret ?? "test-secret-".repeat(4)),
  ).pipe(Layer.provideMerge(Database.layer(db)));
  const provided = program.pipe(
    Effect.provideService(ClientIp, context.ip ?? null),
    Effect.provide(layer),
  );
  const exit = await Effect.runPromiseExit(
    context.now === undefined
      ? provided
      : provided.pipe(Effect.provideService(Clock.Clock, fixedClock(context.now))),
  );
  if (Exit.isSuccess(exit)) return { data: exit.value, error: null };
  const { status, body } = failureResponse(exit.cause);
  if (status === 500) throw new Error(Cause.pretty(exit.cause));
  const { code, ...details } = body;
  return { data: null, error: code, ...details };
}
