import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { runHandler } from "../runtime";
import { parseAlumniDirectory } from "./directory";
import { AlumniUpstream } from "./upstream";

// Service-binding fetches share Workers Cache with browser requests to /api/alumni,
// so most page loads never reach Strapi. The cached JSON is checked like any other.
const fetchDirectory = Effect.gen(function* () {
  if ((yield* AlumniUpstream).outage(getRequest())) return null;
  const response = yield* Effect.tryPromise(() =>
    env.ALUMNI.fetch("https://alumni.internal/api/alumni"),
  );
  if (!response.ok) return null;
  return parseAlumniDirectory(yield* Effect.tryPromise(() => response.json()));
});

/** The directory, or null with a 503 when it is unavailable so the page shows its outage state. */
export const loadAlumniDirectoryPage = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    fetchDirectory.pipe(
      Effect.orElseSucceed(() => null),
      Effect.tap((directory) =>
        Effect.sync(() => {
          if (directory === null) setResponseStatus(503, "Service Unavailable");
        }),
      ),
    ),
  ),
);
