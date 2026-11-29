import { env } from "cloudflare:workers";
import { Layer } from "effect";
import { parseSubmissionEnvironment } from "@g13/env";
import { serverAdapters } from "../adapters";
import { ReviewContextualScreening } from "./contextual";
import { ReviewRateLimit } from "./rate-limit";
import { ReviewScreening } from "./screening";
import { Captcha } from "./turnstile";

// Parsed on use, so a missing review secret fails only the review operation that needs it.
const submissionEnvironment = () => parseSubmissionEnvironment(env);

/** The review feature's live dependencies. Needs `Database`. */
export const reviewsLayer = Layer.mergeAll(
  Captcha.layer((token, remoteip) =>
    serverAdapters.verifyCaptcha({
      secret: submissionEnvironment().TURNSTILE_SECRET_KEY,
      token,
      remoteip,
    }),
  ),
  ReviewScreening.layer(() =>
    serverAdapters.reviewModeration(submissionEnvironment().OPENAI_API_KEY),
  ),
  ReviewContextualScreening.layer(() =>
    serverAdapters.contextualModeration(submissionEnvironment().GROQ_API_KEY),
  ),
  ReviewRateLimit.layer(() => submissionEnvironment().REVIEW_RATE_LIMIT_SECRET),
);
