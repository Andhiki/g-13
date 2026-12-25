import { expect, test } from "bun:test";
import {
  cachePolicy,
  curriculumCacheHeaders,
  resourcesCacheHeaders,
  sitemapCacheHeaders,
} from "./cache-policy";

const request = (path: string, method = "GET") =>
  new Request(`https://example.com${path}`, { method });

test("only successful alumni page GETs and the existing API policy are cacheable", () => {
  expect(cachePolicy(request("/alumni/all"), new Response())).toEqual({
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
    "Cache-Tag": "announcements",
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
  expect(cachePolicy(request("/dashboard"), new Response())).toEqual({
    "Cache-Control": "no-store",
  });
});

test("public pages cache at the edge to minimize Worker invocations", () => {
  const expectedEdge = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "CDN-Cache-Control": "max-age=86400, stale-while-revalidate=604800, stale-if-error=86400",
    "Cache-Tag": "announcements",
  };
  for (const path of ["/exam", "/exam?course=basis-data", "/faq", "/privacy", "/alumni"]) {
    expect(cachePolicy(request(path), new Response())).toEqual(expectedEdge);
    expect(cachePolicy(request(path), new Response(null, { status: 500 }))).toEqual({
      "Cache-Control": "no-store",
    });
  }
  expect(cachePolicy(request("/resources"), new Response())).toEqual(resourcesCacheHeaders);
  expect(cachePolicy(request("/resources"), new Response(null, { status: 500 }))).toEqual({
    "Cache-Control": "no-store",
  });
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

test("the sitemap stays at the edge until a curriculum or lecturer edit purges it", () => {
  expect(cachePolicy(request("/sitemap.xml"), new Response())).toEqual(sitemapCacheHeaders);
  expect(sitemapCacheHeaders["Cache-Tag"].split(",")).toEqual(["curriculum", "sitemap"]);
  expect(cachePolicy(request("/sitemap.xml"), new Response(null, { status: 500 }))).toEqual({
    "Cache-Control": "no-store",
  });
});

test("lecturer pages are never cached, so a hidden review or removed lecturer is gone at once", () => {
  for (const path of ["/lecturers", "/lecturers/some-lecturer"]) {
    expect(cachePolicy(request(path), new Response())).toEqual({ "Cache-Control": "no-store" });
  }
});

test("robots.txt and agent discovery endpoints keep their cache policies", () => {
  expect(cachePolicy(request("/robots.txt"), new Response())).toEqual({
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
  });
  for (const path of [
    "/llms.txt",
    "/llms-full.txt",
    "/.well-known/ai-catalog.json",
    "/.well-known/ard.json",
  ]) {
    expect(cachePolicy(request(path), new Response())).toEqual({ "Cache-Control": "no-store" });
    expect(
      cachePolicy(request(path), new Response(null, { headers: curriculumCacheHeaders })),
    ).toEqual({ "Cache-Control": curriculumCacheHeaders["Cache-Control"] });
  }
});
