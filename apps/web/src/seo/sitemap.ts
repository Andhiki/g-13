import { canonicalUrl } from "./site";

export const MAX_SITEMAP_URLS = 50_000;

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
};

export type SitemapCourse = { id: string };

export type SitemapEdition = {
  curriculum: {
    id: string;
    all: readonly SitemapCourse[];
  };
};

export type SitemapData = {
  editions: readonly SitemapEdition[];
  examCourses: readonly { id: string; createdAt: string | null }[];
  examUpdatedAt?: string;
  lecturers: readonly { id: string }[];
};

const staticPublicPaths = [
  "/",
  "/roadmap",
  "/exam",
  "/faq",
  "/resources",
  "/alumni",
  "/alumni/all",
  "/lecturers",
] as const;

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Formats a timestamp as a W3C date (`YYYY-MM-DD`), or returns undefined when invalid. */
export function formatLastMod(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return undefined;
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Collects every canonical, indexable public URL for the sitemap, without duplicates. */
export function buildSitemapEntries(data: SitemapData): SitemapEntry[] {
  const entries: SitemapEntry[] = [];
  const seen = new Set<string>();
  const examLastMod = formatLastMod(data.examUpdatedAt);

  const add = (loc: string, lastmod?: string) => {
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push(lastmod ? { loc, lastmod } : { loc });
  };

  for (const path of staticPublicPaths) {
    add(canonicalUrl(path), path === "/exam" ? examLastMod : undefined);
  }

  for (const edition of data.editions) {
    for (const course of edition.curriculum.all) {
      add(canonicalUrl("/", { kurikulum: edition.curriculum.id, mk: course.id }));
    }
  }

  for (const course of data.examCourses) {
    add(
      canonicalUrl("/exam", { course: course.id }),
      formatLastMod(course.createdAt) ?? examLastMod,
    );
  }

  for (const lecturer of data.lecturers) {
    add(canonicalUrl(`/lecturers/${encodeURIComponent(lecturer.id)}`));
  }

  return entries;
}

export function renderSitemapUrlset(entries: readonly SitemapEntry[]): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const entry of entries) {
    const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
    lines.push(`  <url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`);
  }
  lines.push("</urlset>", "");
  return lines.join("\n");
}

export function renderSitemapIndex(pageCount: number, lastmod?: string): string {
  const lastmodTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : "";
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (let page = 1; page <= pageCount; page++) {
    const loc = `${canonicalUrl("/sitemap.xml")}?page=${page}`;
    lines.push(`  <sitemap><loc>${escapeXml(loc)}</loc>${lastmodTag}</sitemap>`);
  }
  lines.push("</sitemapindex>", "");
  return lines.join("\n");
}

/**
 * Renders a sitemap XML document (or a sitemap index when there are more than
 * `MAX_SITEMAP_URLS` entries). When `page` is passed (1-indexed), renders that chunk.
 */
export function buildSitemapXml(
  entries: readonly SitemapEntry[],
  options: { page?: number; maxUrls?: number } = {},
): string {
  const maxUrls = options.maxUrls ?? MAX_SITEMAP_URLS;
  if (options.page !== undefined) {
    const start = (options.page - 1) * maxUrls;
    return renderSitemapUrlset(entries.slice(start, start + maxUrls));
  }
  if (entries.length > maxUrls) {
    const pageCount = Math.ceil(entries.length / maxUrls);
    return renderSitemapIndex(pageCount);
  }
  return renderSitemapUrlset(entries);
}
