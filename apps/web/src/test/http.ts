import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import type { HttpClient } from "effect/http";

/** Answers one outgoing request in a test. */
export type FetchStub = (request: Request) => Response | Promise<Response>;

/** A `fetch` that hands every call to `stub` as a `Request`. */
export function stubFetch(stub: FetchStub): typeof globalThis.fetch {
  return Object.assign(
    async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) =>
      stub(new Request(input, init)),
    { preconnect: globalThis.fetch.preconnect },
  );
}

/** Runs a program that needs `HttpClient`, sending its requests to `stub`. */
export function runWithFetch<A, E>(
  program: Effect.Effect<A, E, HttpClient.HttpClient>,
  stub: FetchStub,
): Promise<A> {
  return Effect.runPromise(
    program.pipe(
      Effect.provide(FetchHttpClient.layer),
      Effect.provideService(FetchHttpClient.Fetch, stubFetch(stub)),
    ),
  );
}
