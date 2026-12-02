import { env, waitUntil } from "cloudflare:workers";
import { Layer } from "effect";
import { parseSubmissionEnvironment } from "@g13/env";
import { ReviewContextualScreening } from "./contextual";
import { ModerationTracing, resolveLangfuseConfig } from "./langfuse";
import { ReviewRateLimit } from "./rate-limit";
import { OmniModeration } from "./screening";
import { Captcha } from "./turnstile";

// Parsed on use, so a missing review secret fails only the review operation that needs it.
const submissionEnvironment = () => parseSubmissionEnvironment(env);

/** The review feature's external services. Needs `HttpClient`. */
export const reviewIntegrationsLayer = Layer.mergeAll(
  Captcha.layer(() => submissionEnvironment().TURNSTILE_SECRET_KEY),
  OmniModeration.layer(() => submissionEnvironment().OPENAI_API_KEY),
  ReviewContextualScreening.layer(() => submissionEnvironment().GROQ_API_KEY),
  ModerationTracing.layer(
    () => resolveLangfuseConfig(submissionEnvironment(), import.meta.env.MODE),
    (promise) => waitUntil(promise),
  ),
);

/** Review rate limits. Needs `Database`. */
export const reviewRateLimitLayer = ReviewRateLimit.layer(
  () => submissionEnvironment().REVIEW_RATE_LIMIT_SECRET,
);
