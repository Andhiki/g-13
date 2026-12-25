import { describe, expect, test } from "bun:test";
import { siteOrigin } from "./site";
import { buildSitemapEntries, buildSitemapXml, escapeXml, formatLastMod } from "./sitemap";

const sampleData = {
  editions: [
    {
      curriculum: {
        id: "2026",
        all: [{ id: "PACS262422" }, { id: "PACS262422" }, { id: "MII&1" }],
      },
    },
  ],
  examCourses: [
    { id: "1abc:Basis Data", createdAt: null },
    { id: "2def", createdAt: "2026-09-15T12:00:00.000Z" },
  ],
  examUpdatedAt: "2026-10-28T05:10:46.891Z",
  lecturers: [{ id: "lect-1" }, { id: "lect/2" }],
};

describe("sitemap helpers", () => {
  test("escapes XML special characters", () => {
    expect(escapeXml(`a&b<c>d"e'f`)).toBe("a&amp;b&lt;c&gt;d&quot;e&apos;f");
  });

  test("formats valid dates as YYYY-MM-DD and ignores invalid ones", () => {
    expect(formatLastMod("2026-10-28T05:10:46.891Z")).toBe("2026-10-28");
    expect(formatLastMod("not-a-date")).toBeUndefined();
    expect(formatLastMod(null)).toBeUndefined();
  });

  test("builds deduplicated canonical entries with lastmod where available", () => {
    const entries = buildSitemapEntries(sampleData);
    const locs = entries.map((entry) => entry.loc);

    expect(locs).toContain(`${siteOrigin}/`);
    expect(locs).toContain(`${siteOrigin}/compare`);
    expect(locs).toContain(`${siteOrigin}/roadmap`);
    expect(locs).toContain(`${siteOrigin}/pra-krs`);
    expect(locs).toContain(`${siteOrigin}/exam`);
    expect(locs).toContain(`${siteOrigin}/faq`);
    expect(locs).toContain(`${siteOrigin}/privacy`);
    expect(locs).toContain(`${siteOrigin}/resources`);
    expect(locs).toContain(`${siteOrigin}/alumni`);
    expect(locs).toContain(`${siteOrigin}/alumni/all`);
    expect(locs).toContain(`${siteOrigin}/lecturers`);
    expect(locs).toContain(`${siteOrigin}/?kurikulum=2026&mk=PACS262422`);
    expect(locs).toContain(`${siteOrigin}/?kurikulum=2026&mk=MII%261`);
    expect(locs).toContain(`${siteOrigin}/exam?course=1abc%3ABasis+Data`);
    expect(locs).toContain(`${siteOrigin}/exam?course=2def`);
    expect(locs).toContain(`${siteOrigin}/lecturers/lect-1`);
    expect(locs).toContain(`${siteOrigin}/lecturers/lect%2F2`);

    expect(locs.filter((loc) => loc.endsWith("mk=PACS262422"))).toHaveLength(1);
    expect(entries.find((entry) => entry.loc === `${siteOrigin}/exam`)?.lastmod).toBe("2026-10-28");
    expect(entries.find((entry) => entry.loc === `${siteOrigin}/exam?course=2def`)?.lastmod).toBe(
      "2026-09-15",
    );
    expect(entries.every((entry) => entry.loc.startsWith(siteOrigin))).toBe(true);
    expect(entries.every((entry) => !entry.loc.includes("csugm.andhiki.tech"))).toBe(true);
  });

  test("XML-escapes query separators in urlset output", () => {
    const xml = buildSitemapXml(buildSitemapEntries(sampleData));
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(`<loc>${siteOrigin}/?kurikulum=2026&amp;mk=PACS262422</loc>`);
    expect(xml).toContain(`<loc>${siteOrigin}/exam?course=2def</loc><lastmod>2026-09-15</lastmod>`);
  });

  test("emits a sitemap index when exceeding maxUrls and serves individual pages", () => {
    const entries = [
      { loc: `${siteOrigin}/a` },
      { loc: `${siteOrigin}/b` },
      { loc: `${siteOrigin}/c` },
    ];
    const index = buildSitemapXml(entries, { maxUrls: 2 });
    expect(index).toContain("<sitemapindex");
    expect(index).toContain(`<loc>${siteOrigin}/sitemap.xml?page=1</loc>`);
    expect(index).toContain(`<loc>${siteOrigin}/sitemap.xml?page=2</loc>`);

    const page2 = buildSitemapXml(entries, { maxUrls: 2, page: 2 });
    expect(page2).toContain("<urlset");
    expect(page2).toContain(`<loc>${siteOrigin}/c</loc>`);
    expect(page2).not.toContain(`<loc>${siteOrigin}/a</loc>`);
  });
});
