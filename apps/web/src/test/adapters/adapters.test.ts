import { expect, mock, test } from "bun:test";
import { Effect } from "effect";
import { Captcha } from "@/server/reviews/turnstile";
import { e2eCaptcha } from ".";

test("non-e2e builds use the live integrations", async () => {
  mock.module("cloudflare:workers", () => ({
    env: { REVIEW_RATE_LIMIT_SECRET: "s".repeat(32) },
    // runtime.ts passes `tracing` to the tracer; this test never starts a span.
    tracing: {},
  }));
  const { IntegrationsLayer } = await import("@/server/runtime");
  // The live verifier fails closed without a secret, even for the e2e token.
  const verified = await Effect.runPromise(
    Effect.gen(function* () {
      return yield* (yield* Captcha).verify(e2eCaptcha.verifiedToken, null);
    }).pipe(Effect.provide(IntegrationsLayer)),
  );
  expect(verified).toBe(false);
});
