import { expect, test } from "bun:test";
import { cachePolicy, curriculumCacheHeaders } from "./cache-policy";

const request = (path: string, method = "GET") =>
  new Request(`https://example.com${path}`, { method });

test("only successful alumni page GETs and the existing API policy are cacheable", () => {
  expect(cachePolicy(request("/alumni/all"), new Response())).toEqual({
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
  });
  expect(cachePolicy(request("/alumni/all"), new Response(null, { status: 503 }))).toEqual({
    "Cache-Control": "no-store",
  });
  expect(cachePolicy(request("/alumni/all", "POST"), new Response())).toEqual({
    "Cache-Control": "no-store",
  });
  expect(cachePolicy(request("/api/alumni"), new Response())).toEqual({
    "Cache-Control": "no-store",
  });
  expect(
    cachePolicy(
      request("/api/alumni"),
      new Response(null, { headers: { "Cache-Control": "public, max-age=300" } }),
    ),
  ).toEqual({ "Cache-Control": "public, max-age=300" });
  expect(cachePolicy(request("/faq"), new Response())).toEqual({ "Cache-Control": "no-store" });
});

test("curriculum pages stay at the edge under the tag a dashboard edit purges", () => {
  expect(cachePolicy(request("/"), new Response())).toEqual(curriculumCacheHeaders);
  expect(cachePolicy(request("/roadmap?kurikulum=2026"), new Response())).toEqual(
    curriculumCacheHeaders,
  );
  expect(cachePolicy(request("/"), new Response(null, { status: 500 }))).toEqual({
    "Cache-Control": "no-store",
  });
  expect(
    cachePolicy(
      request("/api/curriculum"),
      new Response(null, { headers: curriculumCacheHeaders }),
    ),
  ).toEqual({ "Cache-Control": curriculumCacheHeaders["Cache-Control"] });
});
