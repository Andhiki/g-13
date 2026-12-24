/** Workers Cache tag of every response built from curriculum data; a dashboard edit purges it. */
export const curriculumCacheTag = "curriculum";

/** Workers Cache tag of the public learning resources page; a dashboard edit purges it. */
export const resourcesCacheTag = "resources";

/** Workers Cache tag of the sitemap; a dashboard edit to a lecturer purges it. */
export const sitemapCacheTag = "sitemap";

/** Workers Cache tag of every public page, since each shows the banner; an edit purges it. */
export const announcementsCacheTag = "announcements";

/**
 * Curriculum responses stay at the edge until a dashboard edit purges them, while browsers
 * revalidate each visit so they see the edit on the next load.
 */
export const curriculumCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=604800, stale-if-error=86400",
  "Cache-Tag": `${curriculumCacheTag},${announcementsCacheTag}`,
};

/** The sitemap lists curriculum courses and lecturers, so an edit to either purges it. */
export const sitemapCacheHeaders = {
  ...curriculumCacheHeaders,
  "Cache-Tag": `${curriculumCacheTag},${sitemapCacheTag}`,
};

/**
 * Public resources stay at the edge until a dashboard edit purges them, while browsers
 * revalidate each visit so they see the edit on the next load.
 */
export const resourcesCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=604800, stale-if-error=86400",
  "Cache-Tag": `${resourcesCacheTag},${announcementsCacheTag}`,
};

const passthroughPaths = new Set([
  "/api/alumni",
  "/api/curriculum",
  "/llms.txt",
  "/llms-full.txt",
  "/.well-known/ai-catalog.json",
  "/.well-known/ard.json",
]);
const curriculumPages = new Set(["/", "/roadmap"]);
const publicEdgePages = new Set(["/exam", "/faq", "/alumni"]);
const publicEdgeCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=86400, stale-while-revalidate=604800, stale-if-error=86400",
  "Cache-Tag": announcementsCacheTag,
};
const staticDocumentCacheHeaders = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=86400",
};

/** The cache headers for a response; endpoints that set their own keep them. */
export function cachePolicy(request: Request, response: Response): Record<string, string> {
  const path = new URL(request.url).pathname;
  if (passthroughPaths.has(path)) {
    return { "Cache-Control": response.headers.get("Cache-Control") ?? "no-store" };
  }
  const cacheable = request.method === "GET" && response.ok;
  if (cacheable && path === "/robots.txt") return staticDocumentCacheHeaders;
  if (cacheable && path === "/alumni/all") {
    return { ...staticDocumentCacheHeaders, "Cache-Tag": announcementsCacheTag };
  }
  if (cacheable && path === "/sitemap.xml") return sitemapCacheHeaders;
  if (cacheable && path === "/resources") return resourcesCacheHeaders;
  if (cacheable && publicEdgePages.has(path)) return publicEdgeCacheHeaders;
  if (cacheable && curriculumPages.has(path)) return curriculumCacheHeaders;
  return { "Cache-Control": "no-store" };
}
