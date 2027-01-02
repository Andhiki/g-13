/** Workers Cache tag of every response built from curriculum data; a dashboard edit purges it. */
export const curriculumCacheTag = "curriculum";

/** Workers Cache tag of the public learning resources page; a dashboard edit purges it. */
export const resourcesCacheTag = "resources";

/** Workers Cache tag of the lecturer directory and the sitemap; a write that changes either purges it. */
export const lecturersCacheTag = "lecturers";

/** Workers Cache tag of every public page, since each shows the banner; an edit purges it. */
export const announcementsCacheTag = "announcements";

const taggedEdgeCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=604800, stale-if-error=86400",
};

/**
 * Curriculum responses stay at the edge until a dashboard edit purges them, while browsers
 * revalidate each visit so they see the edit on the next load.
 */
export const curriculumCacheHeaders = {
  ...taggedEdgeCacheHeaders,
  "Cache-Tag": `${curriculumCacheTag},${announcementsCacheTag}`,
};

/** The sitemap lists curriculum courses and lecturers, so an edit to either purges it. */
export const sitemapCacheHeaders = {
  ...taggedEdgeCacheHeaders,
  "Cache-Tag": `${curriculumCacheTag},${lecturersCacheTag}`,
};

/**
 * The directory shows ratings and course names, so a review, lecturer, or course write purges it.
 * A missed purge must not keep a hidden review's rating up, so each copy also expires after five
 * minutes, the same time the browser keeps the list before it asks again. The page is built from
 * the API's copy, so the two together can last ten.
 */
export const lecturerDirectoryCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=300",
  "Cache-Tag": `${lecturersCacheTag},${announcementsCacheTag}`,
};

/**
 * Public resources stay at the edge until a dashboard edit purges them, while browsers
 * revalidate each visit so they see the edit on the next load.
 */
export const resourcesCacheHeaders = {
  ...taggedEdgeCacheHeaders,
  "Cache-Tag": `${resourcesCacheTag},${announcementsCacheTag}`,
};

const passthroughPaths = new Set([
  "/api/alumni",
  "/api/curriculum",
  "/api/lecturers",
  "/api/syllabus-topics",
  "/llms.txt",
  "/llms-full.txt",
  "/.well-known/ai-catalog.json",
  "/.well-known/ard.json",
]);
const curriculumPages = new Set(["/", "/roadmap"]);
const publicEdgePages = new Set(["/exam", "/faq", "/privacy", "/alumni", "/tebak"]);
const publicEdgeCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=86400, stale-while-revalidate=604800, stale-if-error=86400",
  "Cache-Tag": announcementsCacheTag,
};
const staticDocumentCacheHeaders = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
};

const uncacheableCacheControl = /\b(?:no-store|private)\b/i;

/** The cache headers for a response; endpoints that set their own keep them. */
export function cachePolicy(request: Request, response: Response): Record<string, string> {
  if (
    request.method !== "GET" ||
    !response.ok ||
    request.headers.has("authorization") ||
    response.headers.has("set-cookie")
  ) {
    return { "Cache-Control": "no-store" };
  }
  const path = new URL(request.url).pathname;
  if (passthroughPaths.has(path)) {
    return { "Cache-Control": response.headers.get("Cache-Control") ?? "no-store" };
  }
  // A page that rendered without its banner opts out itself.
  if (uncacheableCacheControl.test(response.headers.get("Cache-Control") ?? "")) {
    return { "Cache-Control": "no-store" };
  }
  if (path === "/robots.txt") return staticDocumentCacheHeaders;
  if (path === "/alumni/all") {
    return { ...staticDocumentCacheHeaders, "Cache-Tag": announcementsCacheTag };
  }
  if (path === "/sitemap.xml") return sitemapCacheHeaders;
  if (path === "/lecturers") return lecturerDirectoryCacheHeaders;
  if (path === "/resources") return resourcesCacheHeaders;
  if (publicEdgePages.has(path)) return publicEdgeCacheHeaders;
  if (curriculumPages.has(path)) return curriculumCacheHeaders;
  return { "Cache-Control": "no-store" };
}

/** Applies `cachePolicy` and drops edge cache headers when the response must not be cached. */
export function applyCachePolicy(request: Request, response: Response): void {
  const headers = cachePolicy(request, response);
  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
  if (uncacheableCacheControl.test(headers["Cache-Control"] ?? "")) {
    response.headers.delete("CDN-Cache-Control");
    response.headers.delete("Cache-Tag");
  }
}
