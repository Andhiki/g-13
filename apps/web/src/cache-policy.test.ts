import { expect, test } from "bun:test";
import {
  applyCachePolicy,
  cachePolicy,
  curriculumCacheHeaders,
  lecturerDirectoryCacheHeaders,
  resourcesCacheHeaders,
  sitemapCacheHeaders,
} from "./cache-policy";

const request = (path: string, init: RequestInit = {}) =>
  new Request(`https://example.com${path}`, init);

test("only successful alumni page GETs and the existing API policy are cacheable", () => {
  expect(cachePolicy(request("/alumni/all"), new Response())).toEqual({
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
    "Cache-Tag": "announcements",
  });
  expect(cachePolicy(request("/alumni/all"), new Response(null, { status: 503 }))).toEqual({
    "Cache-Control": "no-store",
  });
  expect(cachePolicy(request("/alumni/all", { method: "POST" }), new Response())).toEqual({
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
  expect(sitemapCacheHeaders["Cache-Tag"].split(",")).toEqual(["curriculum", "lecturers"]);
  expect(cachePolicy(request("/sitemap.xml"), new Response(null, { status: 500 }))).toEqual({
    "Cache-Control": "no-store",
  });
});

test("the lecturer directory is cached under every tag it depends on and expires within minutes", () => {
  for (const path of ["/lecturers", "/lecturers?sort=rating"]) {
    expect(cachePolicy(request(path), new Response())).toEqual(lecturerDirectoryCacheHeaders);
  }
  expect(lecturerDirectoryCacheHeaders["Cache-Tag"].split(",")).toEqual([
    "lecturers",
    "announcements",
  ]);
  expect(lecturerDirectoryCacheHeaders["CDN-Cache-Control"]).toBe("max-age=300");
});

test("a lecturer's own page is never cached, so a hidden review or removed lecturer is gone at once", () => {
  expect(cachePolicy(request("/lecturers/some-lecturer"), new Response())).toEqual({
    "Cache-Control": "no-store",
  });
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

test("non-GET, redirects, errors, authorization, and set-cookie force no-store and strip edge headers", () => {
  const edgeCachedPaths = [
    "/",
    "/roadmap",
    "/exam",
    "/faq",
    "/alumni",
    "/alumni/all",
    "/lecturers",
    "/resources",
    "/sitemap.xml",
    "/robots.txt",
    "/api/alumni",
    "/api/curriculum",
    "/api/lecturers",
    "/api/syllabus-topics",
    "/llms.txt",
    "/llms-full.txt",
    "/.well-known/ai-catalog.json",
    "/.well-known/ard.json",
  ];
  const badCases = [
    {
      name: "HEAD",
      req: (path: string) => request(path, { method: "HEAD" }),
      res: () => new Response(null, { headers: curriculumCacheHeaders }),
    },
    {
      name: "POST",
      req: (path: string) => request(path, { method: "POST" }),
      res: () => new Response(null, { headers: curriculumCacheHeaders }),
    },
    {
      name: "redirect",
      req: request,
      res: () =>
        new Response(null, {
          status: 302,
          headers: { ...curriculumCacheHeaders, Location: "/dashboard/login" },
        }),
    },
    {
      name: "server error",
      req: request,
      res: () => new Response(null, { status: 500, headers: curriculumCacheHeaders }),
    },
    {
      name: "authorization header",
      req: (path: string) => request(path, { headers: { Authorization: "Bearer secret" } }),
      res: () => new Response(null, { headers: curriculumCacheHeaders }),
    },
    {
      name: "set-cookie response",
      req: request,
      res: () =>
        new Response(null, {
          headers: {
            ...curriculumCacheHeaders,
            "Set-Cookie": "better-auth.session_token=secret; HttpOnly",
          },
        }),
    },
  ];

  for (const path of edgeCachedPaths) {
    for (const bad of badCases) {
      const response = bad.res();
      applyCachePolicy(bad.req(path), response);
      expect(response.headers.get("Cache-Control"), `${bad.name} on ${path}`).toBe("no-store");
      expect(response.headers.get("CDN-Cache-Control"), `${bad.name} on ${path}`).toBeNull();
      expect(response.headers.get("Cache-Tag"), `${bad.name} on ${path}`).toBeNull();
    }
  }
});

test("private, auth, and server-function routes drop stray edge headers and passthrough honors private/no-store", () => {
  for (const path of [
    "/dashboard",
    "/dashboard/login",
    "/dashboard/users",
    "/dashboard/curriculum",
    "/_serverFn/loadAdminUsers",
    "/api/auth/get-session",
  ]) {
    const response = new Response(null, { headers: curriculumCacheHeaders });
    applyCachePolicy(
      request(path, { headers: { Cookie: "better-auth.session_token=abc" } }),
      response,
    );
    expect(response.headers.get("Cache-Control"), path).toBe("no-store");
    expect(response.headers.get("CDN-Cache-Control"), path).toBeNull();
    expect(response.headers.get("Cache-Tag"), path).toBeNull();
  }

  for (const cacheControl of ["no-store", "private, max-age=60"]) {
    const response = new Response(null, {
      headers: {
        "Cache-Control": cacheControl,
        "CDN-Cache-Control": "max-age=604800",
        "Cache-Tag": "curriculum",
      },
    });
    applyCachePolicy(request("/api/curriculum"), response);
    expect(response.headers.get("Cache-Control")).toBe(cacheControl);
    expect(response.headers.get("CDN-Cache-Control")).toBeNull();
    expect(response.headers.get("Cache-Tag")).toBeNull();
  }

  const cleanAlumni = new Response(null, {
    headers: {
      "Cache-Control": "public, max-age=300",
      "CDN-Cache-Control": "public, max-age=3600",
    },
  });
  applyCachePolicy(request("/api/alumni"), cleanAlumni);
  expect(cleanAlumni.headers.get("Cache-Control")).toBe("public, max-age=300");
  expect(cleanAlumni.headers.get("CDN-Cache-Control")).toBe("public, max-age=3600");

  expect(
    cachePolicy(request("/", { headers: { Cookie: "g13-language=en" } }), new Response()),
  ).toEqual(curriculumCacheHeaders);
});
