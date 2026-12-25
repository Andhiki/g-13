import { canonicalUrl } from "./site";

export const MAX_SITEMAP_URLS = 50_000;

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
};

type SitemapCourse = { id: string };

type SitemapEdition = {
  curriculum: {
    id: string;
    all: readonly SitemapCourse[];
  };
};

export type SitemapData = {
  editions: readonly SitemapEdition[];
  examCourses: readonly { id: string; createdAt?: string | null }[];
  examUpdatedAt?: string;
  lecturers: readonly { id: string }[];
};

const staticPublicPaths = [
  "/",
  "/compare",
  "/roadmap",
  "/pra-krs",
  "/exam",
  "/faq",
  "/privacy",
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

function renderXmlDocument(
  rootTag: "urlset" | "sitemapindex",
  itemTag: "url" | "sitemap",
  entries: readonly SitemapEntry[],
): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${rootTag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...entries.map((entry) => {
      const lastmod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
      return `  <${itemTag}><loc>${escapeXml(entry.loc)}</loc>${lastmod}</${itemTag}>`;
    }),
    `</${rootTag}>`,
    "",
  ];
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
    return renderXmlDocument("urlset", "url", entries.slice(start, start + maxUrls));
  }
  if (entries.length > maxUrls) {
    const pageCount = Math.ceil(entries.length / maxUrls);
    const sitemapUrl = canonicalUrl("/sitemap.xml");
    const indexEntries = Array.from({ length: pageCount }, (_, i) => ({
      loc: `${sitemapUrl}?page=${i + 1}`,
    }));
    return renderXmlDocument("sitemapindex", "sitemap", indexEntries);
  }
  return renderXmlDocument("urlset", "url", entries);
}
