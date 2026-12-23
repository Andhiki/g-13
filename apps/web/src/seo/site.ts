/**
 * The one public origin. `csugm.andhiki.tech` and the workers.dev hosts redirect here or are
 * staging, so every canonical, sitemap, Open Graph, and agent URL is built from this value.
 */
export const siteOrigin = "https://csugm.omahti.com";

/**
 * Search parameters that name distinct, indexable content on a page, in the order they appear
 * in a canonical URL. Every other parameter (view state such as a roadmap step, an exam year or
 * file, filters) is dropped, so those URLs fold into the page they refine.
 */
export const canonicalSearchKeys: Readonly<Record<string, readonly string[]>> = {
  "/": ["kurikulum", "mk"],
  "/exam": ["course"],
};

function searchValue(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** A path without its trailing slash; the root stays `/`. */
export function canonicalPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

/** The absolute canonical URL of a page, keeping only its content-naming search parameters. */
export function canonicalUrl(pathname: string, search: Record<string, unknown> = {}): string {
  const path = canonicalPath(pathname);
  const params = new URLSearchParams();
  for (const key of canonicalSearchKeys[path] ?? []) {
    const value = searchValue(search[key]);
    if (value !== undefined) params.set(key, value);
  }
  const query = params.toString();
  return `${siteOrigin}${path === "/" ? "/" : path}${query ? `?${query}` : ""}`;
}
