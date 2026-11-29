import { expect, mock, test } from "bun:test";
import { Effect } from "effect";
import { AlumniUpstream } from "@/server/alumni/upstream";
import { RequestIdentity } from "@/server/request-identity";
import { ReviewContextualScreening } from "@/server/reviews/contextual";
import { OmniModeration } from "@/server/reviews/screening";
import { Captcha } from "@/server/reviews/turnstile";
import { e2eAlumniOutageHeader, e2eCaptcha, e2eClientIp, e2eIntegrationsLayer } from ".";

/** The e2e stand-ins, resolved from the e2e layer. */
function e2eServices() {
  return Effect.runPromise(
    Effect.gen(function* () {
      return {
        captcha: yield* Captcha,
        omni: yield* OmniModeration,
        contextual: yield* ReviewContextualScreening,
        identity: yield* RequestIdentity,
        alumni: yield* AlumniUpstream,
      };
    }).pipe(Effect.provide(e2eIntegrationsLayer())),
  );
}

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

test("e2e integrations accept only the fixture captcha token, clear moderation and pin the client IP", async () => {
  const { captcha, omni, contextual, identity } = await e2eServices();
  expect(await Effect.runPromise(captcha.verify(e2eCaptcha.verifiedToken, null))).toBe(true);
  expect(await Effect.runPromise(captcha.verify("e2e-rejected", null))).toBe(false);
  expect(identity.clientIp(new Request("https://x.test"))).toBe(e2eClientIp);
  expect(await Effect.runPromise(omni.classify({ body: "any text" }))).toBe("clear");
  expect(await Effect.runPromise(contextual.screen({ body: "any text" }))).toBe("clear");
});

test("e2e alumni upstream serves fixtures and simulates an outage on request", async () => {
  const { alumni } = await e2eServices();
  expect(alumni.token()).toBeDefined();
  expect((await Effect.runPromise(alumni.fetchPages("t")))[0]?.data).toHaveLength(3);
  const outage = new Request("https://x.test", { headers: { [e2eAlumniOutageHeader]: "1" } });
  expect(alumni.outage(outage)).toBe(true);
  expect(alumni.outage(new Request("https://x.test"))).toBe(false);
});
