import "@tanstack/react-start/server-only";
import { Context, Data, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import type { StrapiAlumniResponse } from "./directory";

// Server-only configuration for the alumni directory.
// The Strapi token is read from the environment at request time and is never
// serialised into a response, a log line, or the client bundle.

function strapiToken(): string | undefined {
  const token = process.env.STRAPI_API_TOKEN?.trim();
  return token ? token : undefined;
}

export function strapiOrigin(): string {
  const raw = process.env.STRAPI_ORIGIN?.trim();
  try {
    return raw ? new URL(raw).origin : "https://strapi.kagamailkomp.id";
  } catch {
    return "https://strapi.kagamailkomp.id";
  }
}

// Strapi caps pageSize at 100 for this token. Keeping the limit here makes the
// number of upstream requests predictable: 226 public alumni need 3 pages.
const pageSize = 100;

const fields = [
  "fields[0]=name",
  "fields[1]=batch",
  "populate[kontak][fields][0]=linkedin",
  "populate[pekerjaan][fields][0]=currentEmployer",
  "populate[pekerjaan][fields][1]=position",
  "populate[metadata][fields][0]=isPublic",
  "filters[metadata][isPublic][$eq]=true",
  "sort[0]=name:asc",
  "sort[1]=id:asc",
  `pagination[pageSize]=${pageSize}`,
].join("&");

const alumniUpstream = {
  maxPages: 5,
  // Covers every page and body, so a slow Strapi never holds a visitor longer than this.
  // Strapi sleeps when idle, and waking it took 11 seconds when measured in December 2026.
  timeoutMs: 25_000,
  pageUrl: (requestedPageNumber: number) =>
    `${strapiOrigin()}/api/alumnis?${fields}&pagination[page]=${requestedPageNumber}`,
};

/** Strapi answered with something other than one consistent, complete directory. */
export class AlumniUpstreamError extends Data.TaggedError("AlumniUpstreamError")<{
  message: string;
}> {}

const invalid = (message: string) => Effect.fail(new AlumniUpstreamError({ message }));

const PageData = Schema.Struct({ data: Schema.Array(Schema.Unknown) });
const PagePagination = Schema.Struct({
  meta: Schema.Struct({
    pagination: Schema.Struct({
      page: Schema.Unknown,
      pageCount: Schema.Unknown,
      total: Schema.optional(Schema.Unknown),
    }),
  }),
});

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value);

const fetchPage = Effect.fn("fetchAlumniPage")(function* (token: string, pageNumber: number) {
  const client = yield* HttpClient.HttpClient;
  const response = yield* client
    .execute(
      HttpClientRequest.get(alumniUpstream.pageUrl(pageNumber)).pipe(
        HttpClientRequest.bearerToken(token),
        HttpClientRequest.acceptJson,
      ),
    )
    .pipe(
      Effect.mapError(() => new AlumniUpstreamError({ message: "Alumni upstream unreachable" })),
    );
  if (response.status < 200 || response.status >= 300) {
    return yield* invalid(`upstream ${response.status}`);
  }
  const body = yield* response.json.pipe(
    Effect.mapError(() => new AlumniUpstreamError({ message: "Invalid alumni upstream data" })),
  );
  const { data } = yield* Schema.decodeUnknownEffect(PageData)(body).pipe(
    Effect.mapError(() => new AlumniUpstreamError({ message: "Invalid alumni upstream data" })),
  );
  const { meta } = yield* Schema.decodeUnknownEffect(PagePagination)(body).pipe(
    Effect.mapError(
      () => new AlumniUpstreamError({ message: "Invalid alumni upstream pagination" }),
    ),
  );
  return { data, meta };
});

const fetchEveryPage = Effect.fnUntraced(function* (token: string) {
  const pages: StrapiAlumniResponse[] = [];
  let expectedPageCount: number | undefined;
  for (
    let requestedPageNumber = 1;
    requestedPageNumber <= alumniUpstream.maxPages;
    requestedPageNumber++
  ) {
    const page = yield* fetchPage(token, requestedPageNumber);
    const { page: returnedPageNumber, pageCount } = page.meta.pagination;
    if (!isCount(returnedPageNumber) || returnedPageNumber !== requestedPageNumber) {
      return yield* invalid("Invalid alumni upstream page");
    }
    if (!isCount(pageCount) || pageCount < 0) {
      return yield* invalid("Invalid alumni upstream pagination");
    }
    if (pageCount > alumniUpstream.maxPages) {
      return yield* invalid("Alumni upstream page limit exceeded");
    }
    if ((pageCount === 0 && page.data.length > 0) || (pageCount > 0 && page.data.length === 0)) {
      return yield* invalid("Invalid alumni upstream pagination");
    }
    if (expectedPageCount !== undefined && pageCount !== expectedPageCount) {
      return yield* invalid("Inconsistent alumni upstream pagination");
    }
    expectedPageCount = pageCount;
    pages.push(page);
    if (requestedPageNumber >= pageCount) break;
  }
  const incomplete = completeSnapshotError(pages);
  if (incomplete) return yield* invalid(incomplete);
  return pages;
});

/** Every public alumni page, checked to form one consistent, complete snapshot. */
export const fetchAlumniPages = Effect.fn("fetchAlumniPages")((token: string) =>
  fetchEveryPage(token).pipe(
    Effect.timeoutOrElse({
      duration: alumniUpstream.timeoutMs,
      orElse: () => invalid("Alumni upstream unreachable"),
    }),
  ),
);

// Rejects page sets that overlap or fall short of Strapi's reported total, so a
// directory that shifted mid-fetch is never sanitized and cached as a success.
function completeSnapshotError(pages: StrapiAlumniResponse[]): string | undefined {
  const ids = new Set<number>();
  let rowCount = 0;
  let expectedTotal: number | undefined;
  for (const page of pages) {
    const records: unknown[] = Array.isArray(page.data) ? page.data : [];
    rowCount += records.length;
    for (const record of records) {
      if (!record || typeof record !== "object" || !("id" in record)) continue;
      const id = record.id;
      if (typeof id !== "number" || !Number.isSafeInteger(id)) continue;
      if (ids.has(id)) return "Overlapping alumni upstream pages";
      ids.add(id);
    }
    const total = page.meta?.pagination?.total;
    // Strapi omits total on some configurations; only a valid count is checked.
    if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) continue;
    if (expectedTotal !== undefined && total !== expectedTotal) {
      return "Inconsistent alumni upstream total";
    }
    expectedTotal = total;
  }
  if (expectedTotal !== undefined && rowCount !== expectedTotal) {
    return "Incomplete alumni upstream directory";
  }
  return undefined;
}

export const alumniCache =
  "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400";
// s-maxage disables stale serving in Workers Cache; use a separate CDN policy.
export const alumniCdnCache =
  "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400";

/** The Strapi alumni directory. */
export class AlumniUpstream extends Context.Service<
  AlumniUpstream,
  {
    /** The upstream token, or undefined when the directory is not configured. */
    token(): string | undefined;
    fetchPages(token: string): Effect.Effect<StrapiAlumniResponse[], AlumniUpstreamError>;
    /** Whether the directory page should render its outage state for this request. */
    outage(request: Request): boolean;
  }
>()("g13/alumni/AlumniUpstream") {
  /** Strapi over HTTP. Needs `HttpClient`. */
  static readonly layer = Layer.effect(
    AlumniUpstream,
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      return AlumniUpstream.of({
        token: strapiToken,
        fetchPages: (token) =>
          fetchAlumniPages(token).pipe(Effect.provideService(HttpClient.HttpClient, client)),
        outage: () => false,
      });
    }),
  );
}
