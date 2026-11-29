import { Context, Layer } from "effect";

export function reviewClientIp(request: Request): string | null {
  // Cloudflare overwrites this header. Local development uses the loopback identity.
  const host = new URL(request.url).hostname;
  return (
    request.headers.get("cf-connecting-ip") ??
    (host === "localhost" || host === "127.0.0.1" ? "127.0.0.1" : null)
  );
}

/** The requester's IP for rate limits, or null when unknown. Provided per request. */
export class ClientIp extends Context.Service<ClientIp, string | null>()("g13/server/ClientIp") {}

/** Reads the requester's IP from an incoming request. */
export class RequestIdentity extends Context.Service<
  RequestIdentity,
  { clientIp(request: Request): string | null }
>()("g13/server/RequestIdentity") {
  static readonly layer = Layer.succeed(
    RequestIdentity,
    RequestIdentity.of({ clientIp: reviewClientIp }),
  );
}
