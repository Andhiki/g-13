import "@tanstack/react-start/server-only";
import { Cause, Context, Effect, Layer, Option, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { logDependencyFailure } from "../dependency-failure";
import { CaptchaUnavailable } from "./errors";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const SiteverifyResponse = Schema.Struct({
  success: Schema.Boolean,
  "error-codes": Schema.optional(Schema.Array(Schema.String)),
});

// The error codes that blame the visitor's token. Any other code is a fault on
// our side or Cloudflare's, such as `invalid-input-secret` or `internal-error`.
const rejectedTokenCodes = new Set([
  "missing-input-response",
  "invalid-input-response",
  "timeout-or-duplicate",
]);

const unavailable = (reason: string, httpStatus?: number) =>
  Effect.suspend(() => {
    logDependencyFailure({ dependency: "turnstile", reason, httpStatus });
    return Effect.fail(new CaptchaUnavailable({ message: reason }));
  });

/**
 * Validates a Turnstile token with Cloudflare's Siteverify API. Tokens are
 * single-use and expire after 300 seconds, so callers must verify on every
 * submission.
 *
 * Answers false only when Cloudflare rejected the token. A missing secret, a
 * network failure, a timeout or an unusable response is logged and fails with
 * `CaptchaUnavailable`, so a broken verifier never lets spam through.
 */
export const verifyTurnstileToken = Effect.fn("verifyTurnstileToken")(function* ({
  secret,
  token,
  remoteip,
  timeoutMs = 10_000,
}: {
  secret: string;
  token: string;
  remoteip?: string | null;
  timeoutMs?: number;
}) {
  const trimmedSecret = secret.trim();
  const trimmedToken = token.trim();
  if (!trimmedToken) return false;
  if (!trimmedSecret) return yield* unavailable("missing_secret");

  const form = new FormData();
  form.append("secret", trimmedSecret);
  form.append("response", trimmedToken);
  if (remoteip) form.append("remoteip", remoteip);

  const client = yield* HttpClient.HttpClient;
  const { status, body } = yield* client
    .execute(HttpClientRequest.post(SITEVERIFY_URL).pipe(HttpClientRequest.bodyFormData(form)))
    .pipe(
      // Read on any status: Siteverify answers a wrong secret with a 400 whose body says so.
      Effect.flatMap((response) =>
        HttpClientResponse.schemaBodyJson(SiteverifyResponse)(response).pipe(
          Effect.option,
          Effect.map((body) => ({ status: response.status, body: Option.getOrUndefined(body) })),
        ),
      ),
      Effect.timeout(timeoutMs),
      Effect.catch((error) =>
        unavailable(Cause.isTimeoutError(error) ? "timeout" : "fetch_failed"),
      ),
    );
  const ok = status >= 200 && status < 300;
  if (ok && body?.success) return true;
  const fault = body?.["error-codes"]?.find((code) => !rejectedTokenCodes.has(code));
  if (fault) return yield* unavailable(fault, status);
  if (!ok) return yield* unavailable(`http_${status}`, status);
  return body ? false : yield* unavailable("invalid_response", status);
});

/** Verifies a review's captcha token for the requester. False means Cloudflare rejected it. */
export class Captcha extends Context.Service<
  Captcha,
  { verify(token: string, remoteip: string | null): Effect.Effect<boolean, CaptchaUnavailable> }
>()("g13/reviews/Captcha") {
  /** Siteverify with the secret read on each use. Needs `HttpClient`. */
  static readonly layer = (secret: () => string) =>
    Layer.effect(
      Captcha,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient;
        return Captcha.of({
          verify: (token, remoteip) =>
            verifyTurnstileToken({ secret: secret(), token, remoteip }).pipe(
              Effect.provideService(HttpClient.HttpClient, client),
            ),
        });
      }),
    );
}
