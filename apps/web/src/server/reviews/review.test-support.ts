import { Effect, Layer } from "effect";
import type { Database } from "../database";
import { runDatabaseResult } from "../database.test-support";
import type { TestContext, TestDatabase, TestResult } from "../database.test-support";
import type { HttpFailure } from "../http-failure";
import { ClientIp } from "../request-identity";
import { ReviewContextualScreening } from "./contextual";
import type { ReviewContextualResult } from "./contextual";
import { ModerationTracing } from "./langfuse";
import type { OtlpExportTraceServiceRequest } from "./langfuse";
import { moderateLecturerReview as moderateLecturerReviewEffect } from "./moderation.service";
import { ReviewRateLimit } from "./rate-limit";
import { getLecturerReviewsPage as getLecturerReviewsPageEffect } from "./read.service";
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
  db: TestDatabase,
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

export function moderateLecturerReview(
  db: TestDatabase,
  ...args: Parameters<typeof moderateLecturerReviewEffect>
) {
  return runReviewProgram(db, moderateLecturerReviewEffect(...args));
}

export async function getLecturerReviewsPage(
  db: TestDatabase,
  input: Parameters<typeof getLecturerReviewsPageEffect>[0],
) {
  const result = await runReviewProgram(db, getLecturerReviewsPageEffect(input));
  if (result.error !== null) throw new Error(result.error);
  return result.data;
}

export const clearOmniCategories = {
  harassment: false,
  "harassment/threatening": false,
  hate: false,
  "hate/threatening": false,
} as const;

type OmniResultSpec =
  | {
      flagged?: boolean;
      categories: Record<string, unknown>;
      category_scores?: Record<string, number>;
    }
  | Record<string, unknown>;

export function omniResponse(
  entries: readonly OmniResultSpec[],
  options: { model?: string; status?: number; flagged?: boolean } = {},
) {
  const results = entries.map((entry) =>
    "categories" in entry && typeof entry.categories === "object" && entry.categories !== null
      ? { flagged: options.flagged ?? true, ...entry }
      : { flagged: options.flagged ?? true, categories: entry },
  );
  return new Response(
    JSON.stringify({
      ...(options.model ? { model: options.model } : null),
      results,
    }),
    { status: options.status ?? 200 },
  );
}

export function groqResponse(
  content: unknown,
  options: {
    model?: string;
    usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  } = {},
) {
  return new Response(
    JSON.stringify({
      ...(options.model ? { model: options.model } : null),
      choices: [{ message: { content: JSON.stringify(content) } }],
      ...(options.usage ? { usage: options.usage } : null),
    }),
    { status: 200 },
  );
}

export function spansOf(payload: OtlpExportTraceServiceRequest) {
  return payload.resourceSpans[0].scopeSpans[0].spans;
}

export function spanNames(payload: OtlpExportTraceServiceRequest) {
  return spansOf(payload).map((span) => span.name);
}
