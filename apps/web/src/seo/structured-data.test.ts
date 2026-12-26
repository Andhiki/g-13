import { describe, expect, test } from "bun:test";
import { siteOrigin } from "./site";
import { buildBreadcrumbListJsonLd, buildCourseJsonLd, serializeJsonLd } from "./structured-data";

describe("serializeJsonLd", () => {
  test("escapes < so embedded content cannot close the script tag", () => {
    const output = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(output).not.toContain("<");
    expect(output).toContain(String.raw`\u003c/script>`);
    expect(JSON.parse(output)).toEqual({ name: "</script><script>alert(1)</script>" });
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

describe("buildCourseJsonLd", () => {
  test("includes Universitas Gadjah Mada provider, credits, and prerequisite names", () => {
    const schema = buildCourseJsonLd({
      url: `${siteOrigin}/?kurikulum=2026&mk=MII-2001`,
      language: "en",
      courseCode: "MII-2001",
      name: "Data Structures",
      description: "Core data structures course.",
      numberOfCredits: 3,
      prerequisiteNames: ["Programming", "Discrete Mathematics"],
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
      courseCode: "",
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
