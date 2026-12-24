import { siteOrigin } from "./site";

/**
 * Builds `/robots.txt`. Staging builds block all crawling; production welcomes search and AI
 * crawlers while keeping moderation, E2E, and non-public API endpoints (such as auth) disallowed.
 */
export function buildRobotsTxt(options: { staging?: boolean } = {}): string {
  if (options.staging) {
    return ["User-agent: *", "Disallow: /", ""].join("\n");
  }
  return [
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=yes",
    "Allow: /",
    "Allow: /api/curriculum",
    "Allow: /api/alumni",
    "Disallow: /dashboard",
    "Disallow: /__e2e",
    "Disallow: /api/",
    "",
    `Sitemap: ${siteOrigin}/sitemap.xml`,
    "",
  ].join("\n");
}
