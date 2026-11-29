import { Effect, Layer } from "effect";
import type { createDatabase } from "@g13/db/client";
import type { Database } from "../database";
import { runDatabaseResult, type TestContext, type TestResult } from "../database.test-support";
import type { HttpFailure } from "../http-failure";
import { ClientIp } from "../request-identity";
import { ReviewContextualScreening, type ReviewContextualProvider } from "./contextual";
import { ReviewRateLimit } from "./rate-limit";
import { ReviewScreening, type ReviewModerationProvider } from "./screening";
import { Captcha } from "./turnstile";

type ReviewServices =
  Database | ClientIp | Captcha | ReviewScreening | ReviewContextualScreening | ReviewRateLimit;

export type ReviewTestContext = TestContext & {
  ip?: string | null;
  secret?: string;
  verifyCaptcha?: () => Promise<boolean>;
  provider?: ReviewModerationProvider;
  contextualProvider?: ReviewContextualProvider;
};

/**
 * Runs a review program against a real database with test doubles for the
 * captcha and moderation providers. Defects throw, so tests fail loudly.
 */
export function runReviewProgram<A, E extends HttpFailure>(
  db: ReturnType<typeof createDatabase>,
  program: Effect.Effect<A, E, ReviewServices>,
  context: ReviewTestContext = {},
): Promise<TestResult<A>> {
  const {
    verifyCaptcha = async () => true,
    provider = async () => "clear",
    contextualProvider = async () => "clear",
  } = context;
  const reviewLayer = Layer.mergeAll(
    Captcha.layer(() => verifyCaptcha()),
    ReviewScreening.layer(() => provider),
    ReviewContextualScreening.layer(() => contextualProvider),
    ReviewRateLimit.layer(() => context.secret ?? "test-secret-".repeat(4)),
  );
  return runDatabaseResult(
    db,
    program.pipe(Effect.provideService(ClientIp, context.ip ?? null), Effect.provide(reviewLayer)),
    context,
  );
}
