import { env } from "cloudflare:workers";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { Effect, Exit, Layer, ManagedRuntime } from "effect";
import { FetchHttpClient } from "effect/http";
import { createDatabase } from "@g13/db/client";
import { e2eIntegrationsLayer } from "@/test/adapters";
import { AlumniUpstream } from "./alumni/upstream";
import { Database } from "./database";
import { failureResponse, type HttpFailure } from "./http-failure";
import { RequestIdentity } from "./request-identity";
import { reviewIntegrationsLayer, reviewRateLimitLayer } from "./reviews/layer";
import { WorkersTracer } from "./tracer";

/** Everything the server reaches outside the Worker. */
const liveIntegrationsLayer = Layer.mergeAll(
  reviewIntegrationsLayer,
  AlumniUpstream.layer,
  RequestIdentity.layer,
).pipe(Layer.provide(FetchHttpClient.layer));

// The only place a build mode picks a stand-in. Production builds fold the
// comparison to false and drop the e2e layer.
export const IntegrationsLayer =
  import.meta.env.MODE === "local-e2e" ? e2eIntegrationsLayer() : liveIntegrationsLayer;

const AppLayer = Layer.mergeAll(IntegrationsLayer, reviewRateLimitLayer, WorkersTracer).pipe(
  Layer.provideMerge(Database.layer(createDatabase(env.DB))),
);

type AppServices = Layer.Success<typeof AppLayer>;

// Built once per Worker isolate; request-specific services are provided per call.
const runtime = ManagedRuntime.make(AppLayer);

/**
 * Runs a server function's program. Its value is the response; a failure sets
 * the HTTP status and headers and is thrown to the client as `{ code, ...details }`.
 */
export async function runHandler<A, E extends HttpFailure>(
  program: Effect.Effect<A, E, AppServices>,
): Promise<A> {
  const exit = await runtime.runPromiseExit(program);
  if (Exit.isSuccess(exit)) return exit.value;
  const { status, body, headers } = failureResponse(exit.cause);
  setResponseStatus(status);
  for (const [name, value] of Object.entries(headers)) setResponseHeader(name, value);
  throw body;
}

/** Runs work outside a request, such as a cron job, on the same runtime. Failures reject. */
export function runBackground<A>(program: Effect.Effect<A, never, AppServices>): Promise<A> {
  return runtime.runPromise(program);
}
