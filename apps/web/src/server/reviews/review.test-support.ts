import { Effect, Layer } from "effect";
import type { createDatabase } from "@g13/db/client";
import type { Database } from "../database";
import { runDatabaseResult } from "../database.test-support";
import type { TestContext, TestResult } from "../database.test-support";
import type { HttpFailure } from "../http-failure";
import { ClientIp } from "../request-identity";
import { ReviewContextualScreening } from "./contextual";
import type { ReviewContextualResult } from "./contextual";
import { ModerationTracing } from "./langfuse";
import { ReviewRateLimit } from "./rate-limit";
import { OmniModeration } from "./screening";
import type { ReviewScreeningInput, ReviewScreeningResult } from "./screening";
import { Captcha } from "./turnstile";

type ReviewServices =
  | Database
  | ClientIp
  | Captcha
  | OmniModeration
  | ReviewContextualScreening
  | ReviewRateLimit
  | ModerationTracing;

export type ReviewTestContext = TestContext & {
  ip?: string | null;
  secret?: string;
  verifyCaptcha?: () => Promise<boolean>;
  provider?: (input: ReviewScreeningInput) => Promise<ReviewScreeningResult>;
  contextualProvider?: (input: ReviewScreeningInput) => Promise<ReviewContextualResult>;
  tracing?: Layer.Layer<ModerationTracing>;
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
    tracing = ModerationTracing.noopLayer,
  } = context;
  const reviewLayer = Layer.mergeAll(
    Layer.succeed(Captcha, Captcha.of({ verify: () => Effect.promise(verifyCaptcha) })),
    Layer.succeed(
      OmniModeration,
      OmniModeration.of({ classify: (input) => Effect.promise(() => provider(input)) }),
    ),
    Layer.succeed(
      ReviewContextualScreening,
      ReviewContextualScreening.of({
        screen: (input) => Effect.promise(() => contextualProvider(input)),
      }),
    ),
    tracing,
    ReviewRateLimit.layer(() => context.secret ?? "test-secret-".repeat(4)),
  );
  return runDatabaseResult(
    db,
    program.pipe(Effect.provideService(ClientIp, context.ip ?? null), Effect.provide(reviewLayer)),
    context,
  );
}
