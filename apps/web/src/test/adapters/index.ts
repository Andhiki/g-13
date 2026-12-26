import { Effect, Layer } from "effect";
import { AlumniUpstream } from "@/server/alumni/upstream";
import { ErrorWebhook } from "@/server/incidents/webhook";
import { RequestIdentity } from "@/server/request-identity";
import { ReviewContextualScreening } from "@/server/reviews/contextual";
import { ModerationTracing } from "@/server/reviews/langfuse";
import { OmniModeration } from "@/server/reviews/screening";
import { Captcha } from "@/server/reviews/turnstile";

// Stand-ins for the isolated local-e2e Worker. e2e/fixtures relies on these
// values: the fixed IP keys rate-limit rows, and the review form sends the
// verified or rejected captcha token.
const e2eClientIp = "192.0.2.60";
export const e2eCaptcha = { verifiedToken: "e2e-verified" };
const e2eAlumniOutageHeader = "x-e2e-alumni-failure";

const alumniPages = [
  {
    data: [
      { id: 1, name: "Alya Fixture", batch: 2020 },
      { id: 2, name: "Bima Fixture", batch: 2020 },
      { id: 3, name: "Citra Fixture", batch: 2021 },
    ],
    meta: { pagination: { page: 1, pageCount: 1, total: 3 } },
  },
];

/** Every external service the local-e2e Worker replaces. A function, so production builds drop it. */
export const e2eIntegrationsLayer = () =>
  Layer.mergeAll(
    Layer.succeed(
      Captcha,
      Captcha.of({ verify: (token) => Effect.succeed(token.trim() === e2eCaptcha.verifiedToken) }),
    ),
    Layer.succeed(
      OmniModeration,
      OmniModeration.of({ classify: () => Effect.succeed({ result: "clear" }) }),
    ),
    Layer.succeed(
      ReviewContextualScreening,
      ReviewContextualScreening.of({ screen: () => Effect.succeed({ result: "clear" }) }),
    ),
    ModerationTracing.noopLayer,
    ErrorWebhook.disabledLayer,
    Layer.succeed(RequestIdentity, RequestIdentity.of({ clientIp: () => e2eClientIp })),
    Layer.succeed(
      AlumniUpstream,
      AlumniUpstream.of({
        token: () => "isolated-e2e",
        fetchPages: () => Effect.succeed(alumniPages),
        outage: (request) => request.headers.get(e2eAlumniOutageHeader) === "1",
      }),
    ),
  );
