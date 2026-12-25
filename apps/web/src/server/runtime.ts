import { env, tracing } from "cloudflare:workers";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import { Cause, Effect, Exit, Layer, ManagedRuntime } from "effect";
import type { StandardSchema } from "effect";
import { FetchHttpClient } from "effect/http";
import { createDatabase } from "@g13/db/client";
import type { Actor } from "@g13/domain/users";
import { e2eIntegrationsLayer } from "@/test/adapters";
import { projectAdminIdentity } from "./admin/identity";
import type { AdminIdentity, AdminSessionUser } from "./admin/identity";
import { AlumniUpstream } from "./alumni/upstream";
import { Database } from "./database";
import { recordIncidentUser, recordUnexpectedFailure } from "./incidents/capture";
import { ErrorWebhook } from "./incidents/webhook";
import { failureResponse, InvalidInput } from "./http-failure";
import type { FailureResponse, HttpFailure } from "./http-failure";
import { RequestIdentity } from "./request-identity";
import { reviewIntegrationsLayer, reviewRateLimitLayer } from "./reviews/layer";
import { workersTracer } from "./tracer";
import { validateInput } from "./validation";

/** Everything the server reaches outside the Worker. */
const liveIntegrationsLayer = Layer.mergeAll(
  reviewIntegrationsLayer,
  AlumniUpstream.layer,
  RequestIdentity.layer,
  ErrorWebhook.layer,
).pipe(Layer.provide(FetchHttpClient.layer));

// The only place a build mode picks a stand-in. Production builds fold the
// comparison to false and drop the e2e layer.
export const IntegrationsLayer =
  import.meta.env.MODE === "local-e2e" ? e2eIntegrationsLayer() : liveIntegrationsLayer;

const AppLayer = Layer.mergeAll(
  IntegrationsLayer,
  reviewRateLimitLayer,
  workersTracer(tracing),
).pipe(Layer.provideMerge(Database.layer(createDatabase(env.DB))));

export type AppServices = Layer.Success<typeof AppLayer>;

// Built once per Worker isolate; request-specific services are provided per call.
const runtime = ManagedRuntime.make(AppLayer);

/**
 * Runs a server function's program. Its value is the response; a failure sets
 * the HTTP status and headers and is thrown to the client as `{ code, ...details }`.
 * Pass the signed-in `actor` so every span in the request records who made it:
 * the user ID and role only, never contact details.
 */
export async function runHandler<A, E extends HttpFailure>(
  program: Effect.Effect<A, E, AppServices>,
  actor?: Actor,
): Promise<A> {
  if (actor) recordIncidentUser({ id: actor.id, role: actor.role });
  const exit = await runtime.runPromiseExit(
    actor
      ? program.pipe(
          Effect.annotateSpans({ "user.id": actor.id, "user.role": actor.role ?? "none" }),
        )
      : program,
  );
  if (Exit.isSuccess(exit)) return exit.value;
  return respondWithFailure(failureResponse(exit.cause, recordUnexpectedFailure));
}

/** Runs a dashboard page loader and attaches the signed-in user's admin identity. */
export function runAdminPage<A extends Record<string, unknown>, E extends HttpFailure>(
  program: Effect.Effect<A, E, AppServices>,
  user: AdminSessionUser & Actor,
): Promise<A & { identity: AdminIdentity }> {
  return runHandler(
    program.pipe(Effect.map((page) => ({ ...page, identity: projectAdminIdentity(user) }))),
    user,
  );
}

/**
 * A server function's `.validator()`. A rejected payload is answered like a
 * declared failure, a 400 `{ code: "INVALID_INPUT", message }`. TanStack's
 * default throws the raw issue list with neither our status nor a code.
 */
export function validateRequest<I, O>(schema: StandardSchema.StandardSchemaV1<I, O>) {
  return (input: I): O => {
    const result = validateInput(schema, input);
    if (result.success) return result.value;
    const message = result.issues[0]?.message ?? "Check the details and try again.";
    return rejectRequest(new InvalidInput({ message }));
  };
}

/**
 * Ends a request outside an Effect program, such as in middleware or a
 * validator, answering `failure` exactly as `runHandler` would.
 */
export function rejectRequest(failure: HttpFailure): never {
  return respondWithFailure(failureResponse(Cause.fail(failure), recordUnexpectedFailure));
}

function respondWithFailure({ status, body, headers }: FailureResponse): never {
  setResponseStatus(status);
  for (const [name, value] of Object.entries(headers)) setResponseHeader(name, value);
  // oxlint-disable-next-line typescript/only-throw-error -- TanStack Start sends a thrown body as the response
  throw body;
}

/** Runs work outside a request, such as a cron job, on the same runtime. Failures reject. */
export function runBackground<A>(program: Effect.Effect<A, never, AppServices>): Promise<A> {
  return runtime.runPromise(program);
}
