import { describe, expect, test } from "bun:test";
import { siteOrigin } from "./site";
import {
  buildBreadcrumbListJsonLd,
  buildCollectionPageJsonLd,
  buildCourseJsonLd,
  buildFaqPageJsonLd,
  buildSiteGraphJsonLd,
  jsonLdScript,
  serializeJsonLd,
} from "./structured-data";

describe("serializeJsonLd", () => {
  test("escapes < so embedded content cannot close the script tag", () => {
    const output = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(output).not.toContain("<");
    expect(output).toContain(String.raw`\u003c/script>`);
    expect(JSON.parse(output)).toEqual({ name: "</script><script>alert(1)</script>" });
  });

  test("jsonLdScript returns an application/ld+json script descriptor", () => {
    const script = jsonLdScript({ "@type": "Thing", name: "a < b" });
    expect(script.type).toBe("application/ld+json");
    expect(script.children).not.toContain("<");
  });
});

describe("buildSiteGraphJsonLd", () => {
  test("includes Organization and WebSite linked by @id", () => {
    const graph = buildSiteGraphJsonLd({
      siteName: "Semua tentang Ilkom UGM",
      description: "Panduan kurikulum Ilmu Komputer UGM.",
      language: "id",
    });
    expect(graph["@context"]).toBe("https://schema.org");
    const [org, site] = graph["@graph"];
    expect(org["@type"]).toBe("Organization");
    expect(org.url).toBe(`${siteOrigin}/`);
    expect(org.sameAs).toContain("https://github.com/Andhiki/g-13");
    expect(site["@type"]).toBe("WebSite");
    expect(site.url).toBe(`${siteOrigin}/`);
    expect(site.inLanguage).toBe("id");
    expect(site.publisher).toEqual({ "@id": org["@id"] });
  });
});

describe("buildBreadcrumbListJsonLd", () => {
  test("numbers items sequentially from 1", () => {
    const schema = buildBreadcrumbListJsonLd([
      { name: "Beranda", url: `${siteOrigin}/` },
      { name: "Arsip Ujian", url: `${siteOrigin}/exam` },
      { name: "Basis Data", url: `${siteOrigin}/exam?course=basdat` },
    ]);
    expect(schema["@type"]).toBe("BreadcrumbList");
    expect(schema.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Beranda", item: `${siteOrigin}/` },
      { "@type": "ListItem", position: 2, name: "Arsip Ujian", item: `${siteOrigin}/exam` },
      {
        "@type": "ListItem",
        position: 3,
        name: "Basis Data",
        item: `${siteOrigin}/exam?course=basdat`,
      },
    ]);
  });
});

describe("buildFaqPageJsonLd", () => {
  test("maps questions and answers to Question/Answer entities", () => {
    const schema = buildFaqPageJsonLd({
      url: `${siteOrigin}/faq`,
      language: "id",
      items: [{ question: "Berapa SKS?", answer: "Minimal 144 SKS." }],
    });
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.url).toBe(`${siteOrigin}/faq`);
    expect(schema.inLanguage).toBe("id");
    expect(schema.mainEntity).toEqual([
      {
        "@type": "Question",
        name: "Berapa SKS?",
        acceptedAnswer: { "@type": "Answer", text: "Minimal 144 SKS." },
      },
    ]);
  });
});

describe("buildCourseJsonLd", () => {
  test("includes Universitas Gadjah Mada provider, credits, and prerequisite names", () => {
    const schema = buildCourseJsonLd({
      url: `${siteOrigin}/?kurikulum=2026&mk=MII-2001`,
      language: "en",
      courseCode: "MII-2001",
      name: "Data Structures",
      description: "Core data structures course.",
      numberOfCredits: 3,
      prerequisiteNames: ["Programming", "Discrete Mathematics", " "],
    });
    expect(schema["@type"]).toBe("Course");
    expect(schema.courseCode).toBe("MII-2001");
    expect(schema.name).toBe("Data Structures");
    expect(schema.numberOfCredits).toBe(3);
    expect(schema.coursePrerequisites).toEqual(["Programming", "Discrete Mathematics"]);
    expect(schema.provider).toEqual({
      "@type": "CollegeOrUniversity",
      name: "Universitas Gadjah Mada",
      sameAs: "https://ugm.ac.id",
    });
  });

  test("omits optional fields when empty or missing", () => {
    const schema = buildCourseJsonLd({
      url: `${siteOrigin}/?kurikulum=2026&mk=SLOT`,
      language: "id",
      courseCode: " ",
      name: "Slot Pilihan",
      description: "Slot mata kuliah pilihan.",
      numberOfCredits: null,
      prerequisiteNames: [],
    });
    expect("courseCode" in schema).toBe(false);
    expect("numberOfCredits" in schema).toBe(false);
    expect("coursePrerequisites" in schema).toBe(false);
  });
});

describe("buildCollectionPageJsonLd", () => {
  test("includes ItemList count when provided", () => {
    const schema = buildCollectionPageJsonLd({
      url: `${siteOrigin}/exam`,
      language: "id",
      name: "Arsip Soal UTS & UAS",
      description: "Arsip soal ujian.",
      numberOfItems: 42,
    });
    expect(schema["@type"]).toBe("CollectionPage");
    expect(schema.mainEntity).toEqual({ "@type": "ItemList", numberOfItems: 42 });
  });
});
