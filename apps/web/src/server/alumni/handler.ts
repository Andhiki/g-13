import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { recordIncidentError } from "../incidents/capture";
import { runHandler } from "../runtime";
import { parseAlumniDirectory } from "./directory";
import { AlumniUpstream } from "./upstream";

// Service-binding fetches share Workers Cache with browser requests to /api/alumni,
// so most page loads never reach Strapi. The cached JSON is checked like any other.
const fetchDirectory = Effect.gen(function* () {
  if ((yield* AlumniUpstream).outage(getRequest())) {
    recordIncidentError(new Error("Alumni directory simulated outage is active"));
    return null;
  }
  const response = yield* Effect.tryPromise(() =>
    env.SELF.fetch("https://self.internal/api/alumni"),
  );
  if (!response.ok) {
    const body = yield* Effect.tryPromise(() => response.text()).pipe(
      Effect.orElseSucceed(() => ""),
    );
    recordIncidentError(
      new Error(
        `Internal /api/alumni request failed with ${response.status}${body ? `: ${body.slice(0, 300)}` : ""}`,
      ),
    );
    return null;
  }
  return parseAlumniDirectory(yield* Effect.tryPromise(() => response.json()));
});

/** The directory, or null with a 503 when it is unavailable so the page shows its outage state. */
export const loadAlumniDirectoryPage = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    fetchDirectory.pipe(
      Effect.tapError((error) => Effect.sync(() => recordIncidentError(error))),
      Effect.orElseSucceed(() => null),
      Effect.tap((directory) =>
        Effect.sync(() => {
          if (directory === null) setResponseStatus(503, "Service Unavailable");
        }),
      ),
    ),
  ),
);
