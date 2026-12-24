import { describe, expect, test } from "bun:test";
import { canonicalPath, canonicalUrl, siteOrigin } from "./site";

describe("canonicalUrl", () => {
  test("uses the public origin and drops trailing slashes", () => {
    expect(canonicalUrl("/")).toBe(`${siteOrigin}/`);
    expect(canonicalUrl("/faq/")).toBe(`${siteOrigin}/faq`);
    expect(canonicalPath("")).toBe("/");
  });

  test("keeps only content-naming parameters, in a fixed order", () => {
    expect(canonicalUrl("/", { mk: "MII-1", kurikulum: 2026, view: "list" })).toBe(
      `${siteOrigin}/?kurikulum=2026&mk=MII-1`,
    );
    expect(canonicalUrl("/exam", { course: "basis-data", year: "2023", file: "x" })).toBe(
      `${siteOrigin}/exam?course=basis-data`,
    );
    expect(canonicalUrl("/roadmap", { lulus: 8, semesterPaparan: 6 })).toBe(
      `${siteOrigin}/roadmap`,
    );
  });

  test("ignores empty values", () => {
    expect(canonicalUrl("/exam", { course: "" })).toBe(`${siteOrigin}/exam`);
  });
});
