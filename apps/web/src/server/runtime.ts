import { env } from "cloudflare:workers";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { Effect, Exit, Layer, ManagedRuntime } from "effect";
import { createDatabase } from "@g13/db/client";
import { Database } from "./database";
import { failureResponse, type HttpFailure } from "./http-failure";
import { reviewsLayer } from "./reviews/layer";
import { WorkersTracer } from "./tracer";

const AppLayer = reviewsLayer.pipe(
  Layer.provideMerge(Database.layer(createDatabase(env.DB))),
  Layer.merge(WorkersTracer),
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
