import "@tanstack/react-start/server-only";
import { Effect } from "effect";
import { recordIncidentError } from "../incidents/capture";
import { collectAlumni } from "./directory";
import type { AlumniDirectoryData } from "./directory";
import { alumniCache, alumniCdnCache, AlumniUpstream } from "./upstream";

export type AlumniDirectoryResult =
  | { status: "ok"; data: AlumniDirectoryData }
  | { status: "unconfigured" }
  | { status: "upstream-error" };

/** Fetches and sanitises the whole directory. Never fails. */
export const loadAlumniDirectory: Effect.Effect<AlumniDirectoryResult, never, AlumniUpstream> =
  Effect.gen(function* () {
    const upstream = yield* AlumniUpstream;
    const token = upstream.token();
    if (!token) {
      recordIncidentError(new Error("ALUMNI_API_TOKEN is not configured"));
      return { status: "unconfigured" };
    }
    return yield* upstream.fetchPages(token).pipe(
      Effect.map((pages): AlumniDirectoryResult => ({ status: "ok", data: collectAlumni(pages) })),
      Effect.tapError((error) => Effect.sync(() => recordIncidentError(error))),
      Effect.orElseSucceed((): AlumniDirectoryResult => ({ status: "upstream-error" })),
    );
  });

/**
 * The /api/alumni HTTP contract: cacheable JSON on success, an uncached 503 when
 * unconfigured, and an uncached 502 that never carries upstream detail (it can
 * contain request URLs or token fragments).
 */
export function alumniDirectoryResponse(result: AlumniDirectoryResult): Response {
  switch (result.status) {
    case "ok":
      return Response.json(result.data, {
        headers: {
          "cache-control": alumniCache,
          "cdn-cache-control": alumniCdnCache,
          "content-type": "application/json; charset=utf-8",
        },
      });
    case "unconfigured":
      return Response.json(
        { error: "unconfigured" },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    case "upstream-error":
      return Response.json(
        { error: "upstream" },
        { status: 502, headers: { "cache-control": "no-store" } },
      );
  }
}
