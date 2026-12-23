/** Workers Cache tag of every response built from curriculum data; a dashboard edit purges it. */
export const curriculumCacheTag = "curriculum";

/**
 * Curriculum responses stay at the edge until a dashboard edit purges them, while browsers
 * revalidate each visit so they see the edit on the next load.
 */
export const curriculumCacheHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "CDN-Cache-Control": "max-age=604800, stale-if-error=86400",
  "Cache-Tag": curriculumCacheTag,
};

const passthroughPaths = new Set([
  "/api/alumni",
  "/api/curriculum",
  "/llms.txt",
  "/llms-full.txt",
  "/.well-known/ai-catalog.json",
  "/.well-known/ard.json",
]);
const curriculumPages = new Set(["/", "/roadmap", "/sitemap.xml"]);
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
  if (cacheable && (path === "/alumni/all" || path === "/robots.txt")) {
    return staticDocumentCacheHeaders;
  }
  if (cacheable && curriculumPages.has(path)) return curriculumCacheHeaders;
  return { "Cache-Control": "no-store" };
}
