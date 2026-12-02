import "@tanstack/react-start/server-only";
import { Context, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const SiteverifyResponse = Schema.Struct({ success: Schema.Boolean });

// Validates a Turnstile token with Cloudflare's Siteverify API. Tokens are
// single-use and expire after 300 seconds, so callers must verify on every
// submission. Any network failure, timeout, or malformed response is treated as
// a failed verification (fail closed) so a broken verifier never lets spam through.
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
  if (!trimmedSecret || !trimmedToken) return false;

  const form = new FormData();
  form.append("secret", trimmedSecret);
  form.append("response", trimmedToken);
  if (remoteip) form.append("remoteip", remoteip);

  const client = yield* HttpClient.HttpClient;
  return yield* client
    .execute(HttpClientRequest.post(SITEVERIFY_URL).pipe(HttpClientRequest.bodyFormData(form)))
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpClientResponse.schemaBodyJson(SiteverifyResponse)),
      Effect.map((result) => result.success),
      Effect.timeout(timeoutMs),
      Effect.orElseSucceed(() => false),
    );
});

/** Verifies a review's captcha token for the requester. Fails closed: errors count as unverified. */
export class Captcha extends Context.Service<
  Captcha,
  { verify(token: string, remoteip: string | null): Effect.Effect<boolean> }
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
