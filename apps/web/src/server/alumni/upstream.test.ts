import { expect, mock, test } from "bun:test";
import { Effect, Fiber } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { runWithFetch } from "@/test/http";
import type { FetchStub } from "@/test/http";
import { collectAlumni } from "./directory";
import { fetchAlumniPages, strapiOrigin } from "./upstream";

/** A Strapi stand-in; each test queues its responses. */
const upstreamMock = () => mock(async (_request: Request) => new Response(null, { status: 500 }));

function fetchPages(stub: FetchStub) {
  return runWithFetch(fetchAlumniPages("test-token"), stub);
}

test("Strapi origin falls back to the canonical host for empty or invalid values", () => {
  const original = process.env.STRAPI_ORIGIN;
  try {
    delete process.env.STRAPI_ORIGIN;
    expect(strapiOrigin()).toBe("https://strapi.kagamailkomp.id");
    process.env.STRAPI_ORIGIN = "   ";
    expect(strapiOrigin()).toBe("https://strapi.kagamailkomp.id");
    process.env.STRAPI_ORIGIN = "not a url";
    expect(strapiOrigin()).toBe("https://strapi.kagamailkomp.id");
  } finally {
    if (original === undefined) delete process.env.STRAPI_ORIGIN;
    else process.env.STRAPI_ORIGIN = original;
  }
});

test("Strapi origin accepts a valid override and drops any path", () => {
  const original = process.env.STRAPI_ORIGIN;
  try {
    process.env.STRAPI_ORIGIN = "https://staging.example.com/some/path";
    expect(strapiOrigin()).toBe("https://staging.example.com");
  } finally {
    if (original === undefined) delete process.env.STRAPI_ORIGIN;
    else process.env.STRAPI_ORIGIN = original;
  }
});

test("fetches each upstream page and stops at the reported page count", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [2], meta: { pagination: { page: 2, pageCount: 2 } } }),
    );
  const pages = await fetchPages(fetchSpy);
  expect(pages.map((page) => page.data)).toEqual([[1], [2]]);
  expect(fetchSpy).toHaveBeenCalledTimes(2);
  expect(new URL(fetchSpy.mock.calls[1]?.[0].url ?? "").searchParams.get("pagination[page]")).toBe(
    "2",
  );
  const headers = fetchSpy.mock.calls[0]?.[0].headers;
  expect(headers?.get("authorization")).toBe("Bearer test-token");
  expect(headers?.get("accept")).toBe("application/json");
});

test("rejects upstream errors without returning partial pages", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(new Response(null, { status: 503 }));
  await expect(fetchPages(fetchSpy)).rejects.toThrow("upstream 503");
});

test.each([null, { error: "unavailable" }, { data: {} }])(
  "rejects a successful upstream response with an invalid data envelope",
  async (body) => {
    const fetchSpy = upstreamMock().mockResolvedValue(Response.json(body));
    try {
      await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream data");
    } finally {
      fetchSpy.mockRestore();
    }
  },
);

test("rejects a successful upstream response without pagination metadata", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(Response.json({ data: [1] }));
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream pagination");
});

test("rejects a malformed later page instead of returning a partial directory", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [], meta: { pagination: { page: 2, pageCount: "2" } } }),
    );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream pagination");
  expect(fetchSpy).toHaveBeenCalledTimes(2);
});

test("rejects an empty page when Strapi reports a positive page count", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(
    Response.json({ data: [], meta: { pagination: { page: 1, pageCount: 1 } } }),
  );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream pagination");
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("rejects an empty later page instead of returning an incomplete directory", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [], meta: { pagination: { page: 2, pageCount: 2 } } }),
    );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream pagination");
  expect(fetchSpy).toHaveBeenCalledTimes(2);
});

test("rejects a repeated page response instead of returning duplicate upstream pages", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Invalid alumni upstream page");
  expect(fetchSpy).toHaveBeenCalledTimes(2);
});

test("rejects a page count that changes while fetching the directory", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(
      Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 2 } } }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: [2], meta: { pagination: { page: 2, pageCount: 3 } } }),
    );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Inconsistent alumni upstream pagination");
  expect(fetchSpy).toHaveBeenCalledTimes(2);
});

test("rejects directories larger than the upstream page limit instead of returning partial data", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(
    Response.json({ data: [1], meta: { pagination: { page: 1, pageCount: 6 } } }),
  );
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Alumni upstream page limit exceeded");
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("accepts a valid empty directory", async () => {
  const body = { data: [], meta: { pagination: { page: 1, pageCount: 0, total: 0 } } };
  const fetchSpy = upstreamMock().mockResolvedValue(Response.json(body));
  expect(await fetchPages(fetchSpy)).toEqual([body]);
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

const alumniPage = (page: number, pageCount: number, total: number | undefined, ids: number[]) =>
  Response.json({
    data: ids.map((id) => ({ id, name: `Alumni ${id}`, batch: 2020 })),
    meta: { pagination: { page, pageCount, total } },
  });

test("rejects correctly numbered pages that repeat an upstream record id", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(alumniPage(1, 2, 4, [1, 2]))
    .mockResolvedValueOnce(alumniPage(2, 2, 4, [2, 3]));
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Overlapping alumni upstream pages");
});

test("rejects a nonempty page set shorter than the reported total", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(alumniPage(1, 2, 5, [1, 2]))
    .mockResolvedValueOnce(alumniPage(2, 2, 5, [3, 4]));
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Incomplete alumni upstream directory");
});

test("rejects a reported total that changes while fetching the directory", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(alumniPage(1, 2, 4, [1, 2]))
    .mockResolvedValueOnce(alumniPage(2, 2, 3, [3]));
  await expect(fetchPages(fetchSpy)).rejects.toThrow("Inconsistent alumni upstream total");
});

test("accepts a complete multi-page directory whose rows match the reported total", async () => {
  const fetchSpy = upstreamMock()
    .mockResolvedValueOnce(alumniPage(1, 2, 3, [1, 2]))
    .mockResolvedValueOnce(alumniPage(2, 2, 3, [3]));
  const pages = await fetchPages(fetchSpy);
  expect(collectAlumni(pages).items.map((item) => item.id)).toEqual([1, 2, 3]);
});

test("counts unusable records toward the total and leaves them to the sanitizer", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(
    Response.json({
      data: [{ id: 1, name: "Alya", batch: 2020 }, { id: 2 }, null],
      meta: { pagination: { page: 1, pageCount: 1, total: 3 } },
    }),
  );
  const pages = await fetchPages(fetchSpy);
  expect(collectAlumni(pages).items.map((item) => item.id)).toEqual([1]);
});

test("ignores malformed total metadata", async () => {
  const fetchSpy = upstreamMock().mockResolvedValue(
    Response.json({
      data: [{ id: 1, name: "Alya", batch: 2020 }],
      meta: { pagination: { page: 1, pageCount: 1, total: "9" } },
    }),
  );
  expect(await fetchPages(fetchSpy)).toHaveLength(1);
});

/** Fetches one page from a Strapi that takes `seconds` to answer, on a simulated clock. */
function fetchFromSlowStrapi(seconds: number) {
  const client = HttpClient.make((request) =>
    Effect.sleep(seconds * 1000).pipe(
      Effect.as(HttpClientResponse.fromWeb(request, alumniPage(1, 1, 1, [1]))),
    ),
  );
  return fetchOnTestClock(client, seconds);
}

/** Fetches the directory through `client` while the simulated clock advances `seconds`. */
function fetchOnTestClock(client: HttpClient.HttpClient, seconds: number) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const fetching = yield* Effect.forkChild(fetchAlumniPages("test-token"));
      yield* TestClock.adjust(seconds * 1000);
      return yield* Fiber.join(fetching);
    }).pipe(
      Effect.provideService(HttpClient.HttpClient, client),
      Effect.provide(TestClock.layer()),
    ),
  );
}

test("waits out a Strapi cold start", async () => {
  expect(await fetchFromSlowStrapi(15)).toHaveLength(1);
});

test("gives up on a Strapi that stays unreachable", async () => {
  await expect(fetchFromSlowStrapi(60)).rejects.toThrow("Alumni upstream unreachable");
});

test("gives up when pages answer slowly one after another", async () => {
  const client = HttpClient.make((request, url) => {
    const page = Number(url.searchParams.get("pagination[page]"));
    return Effect.sleep(20_000).pipe(
      Effect.as(HttpClientResponse.fromWeb(request, alumniPage(page, 5, 5, [page]))),
    );
  });
  await expect(fetchOnTestClock(client, 100)).rejects.toThrow("Alumni upstream unreachable");
});

test("gives up when Strapi stops partway through a response body", async () => {
  const client = HttpClient.make((request) =>
    Effect.succeed(HttpClientResponse.fromWeb(request, new Response(new ReadableStream()))),
  );
  await expect(fetchOnTestClock(client, 60)).rejects.toThrow("Alumni upstream unreachable");
});
