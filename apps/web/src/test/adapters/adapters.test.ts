import { expect, mock, test } from "bun:test";
import { Effect } from "effect";
import { CaptchaUnavailable } from "@/server/reviews/errors";
import { Captcha } from "@/server/reviews/turnstile";
import { e2eCaptcha } from ".";

test("non-e2e builds use the live integrations", async () => {
  await mock.module("cloudflare:workers", () => ({
    env: { REVIEW_RATE_LIMIT_SECRET: "s".repeat(32), CF_VERSION_METADATA: { id: "test" } },
    // runtime.ts passes `tracing` to the tracer and layer.ts passes `waitUntil`; this test starts neither.
    tracing: {},
    waitUntil: () => {},
  }));
  const { IntegrationsLayer } = await import("@/server/runtime");
  // The live verifier fails closed without a secret, even for the e2e token.
  const failure = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* (yield* Captcha).verify(e2eCaptcha.verifiedToken, null);
    }).pipe(Effect.flip, Effect.provide(IntegrationsLayer)),
  );
  expect(failure).toBeInstanceOf(CaptchaUnavailable);
});
