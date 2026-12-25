import { describe, expect, test } from "bun:test";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import type { CurriculumEdition } from "@g13/domain/curricula";
import { siteOrigin } from "@/seo/site";
import { buildArdManifest } from "./ard";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import { buildRoadmapToolUrl } from "./roadmap-url";
import { webMcpToolSchemas } from "./webmcp-schemas";

const sampleCatalog: CurriculumEdition[] = [
  {
    curriculum: {
      id: CurriculumId.make("2026"),
      edition: "Kurikulum 2026",
      all: [
        {
          id: CurriculumCourseId.make("prog-1"),
          code: "CS101",
          title: "Pemrograman 1",
          englishTitle: "Programming 1",
          placements: [
            {
              section: "core",
              label: "Wajib",
              group: "Wajib",
              groupKind: "none",
              semester: 1,
              semesterLabel: "1",
              credits: 3,
              prerequisiteRaw: "-",
              printedPage: 10,
              pdfPage: 12,
            },
          ],
        },
        {
          id: CurriculumCourseId.make("asd"),
          code: "CS102",
          title: "Algoritma dan Struktur Data",
          englishTitle: "Algorithms and Data Structures",
          placements: [
            {
              section: "core",
              label: "Wajib",
              group: "Wajib",
              groupKind: "none",
              semester: 2,
              semesterLabel: "2",
              credits: 3,
              prerequisiteRaw: "CS101",
              printedPage: 11,
              pdfPage: 13,
            },
          ],
        },
      ],
      core: [],
      electives: [],
      groups: [],
      requiredCredits: 144,
      totalCredits: 150,
      summary: "Sample 2026 curriculum summary.",
      sourceTitle: "Buku Panduan 2026",
      sourceUrl: "https://example.com/guide.pdf",
      readingNotes: ["Sample reading note."],
    },
    rules: {
      choiceDetail: "",
      interestMode: "specialization",
      doubleDegreeWithoutInterest: false,
      excludedCoreIds: [],
      preferredElectives: {},
      internship: { kind: "activity", note: "", noInternshipNote: null, options: [] },
      exposure: { internshipDetail: "", doubleDegreeDetail: "" },
      scheduling: {
        graduationIds: [],
        proposalId: "",
        proposalAfterRequirements: false,
        practicalWorkId: null,
        beforeDoubleDegree: [],
        overflowCourseIds: [],
        electiveSemesterStep: 1,
        communityService: null,
        starredPrerequisitesConcurrent: false,
      },
    },
    relations: [
      {
        source: CurriculumCourseId.make("prog-1"),
        target: CurriculumCourseId.make("asd"),
        timing: "before",
      },
    ],
  },
];

describe("buildLlmsTxt", () => {
  test("follows llmstxt.org structure and uses canonical siteOrigin URLs", () => {
    const content = buildLlmsTxt();
    expect(content.startsWith("# CS UGM")).toBe(true);
    expect(content).toContain("\n> ");
    expect(content).toContain(`(${siteOrigin}/)`);
    expect(content).toContain(`(${siteOrigin}/roadmap)`);
    expect(content).toContain(`(${siteOrigin}/exam)`);
    expect(content).toContain(`(${siteOrigin}/faq)`);
    expect(content).toContain(`(${siteOrigin}/privacy)`);
    expect(content).toContain(`(${siteOrigin}/resources)`);
    expect(content).toContain(`(${siteOrigin}/lecturers)`);
    expect(content).toContain(`(${siteOrigin}/alumni)`);
    expect(content).toContain(`(${siteOrigin}/alumni/all)`);
    expect(content).toContain(`(${siteOrigin}/api/curriculum)`);
    expect(content).toContain(`(${siteOrigin}/api/alumni)`);
    expect(content).toContain(`(${siteOrigin}/llms-full.txt)`);
    expect(content).toContain(`(${siteOrigin}/.well-known/ai-catalog.json)`);
    expect(content).toContain(`(${siteOrigin}/sitemap.xml)`);
    expect(content).not.toContain("csugm.andhiki.tech");
    expect(content).not.toContain(`${siteOrigin}/api/auth`);
  });
});

describe("buildLlmsFullTxt", () => {
  test("renders curricula with resolved prerequisites, FAQ sections, and exam archive index", () => {
    const content = buildLlmsFullTxt({
      catalog: sampleCatalog,
      faqSections: [{ id: "graduation", title: "Credits & Graduation" }],
      faqQuestions: [
        {
          section: "graduation",
          question: "How many SKS are needed?",
          answer: "At least 144 SKS.",
        },
      ],
      examIndex: [
        { id: "basis-data", name: "Basis Data", years: ["2024", "2023"] },
        { id: "agama", name: "Agama", years: [] },
      ],
    });

    expect(content).toContain("### Kurikulum 2026 (2026)");
    expect(content).toContain("CS101 — Pemrograman 1 (Programming 1)");
    expect(content).toContain("Prerequisites: CS101 Pemrograman 1");
    expect(content).toContain(`${siteOrigin}/?kurikulum=2026&mk=asd`);
    expect(content).toContain("### Credits & Graduation");
    expect(content).toContain("#### How many SKS are needed?");
    expect(content).toContain("At least 144 SKS.");
    expect(content).toContain(`[Basis Data](${siteOrigin}/exam?course=basis-data): 2024, 2023`);
    expect(content).toContain(`[Agama](${siteOrigin}/exam?course=agama): No years listed`);
    expect(content).not.toContain("csugm.andhiki.tech");
  });
});

describe("buildArdManifest", () => {
  test("emits a valid ARD v0.91 manifest referencing canonical URLs and WebMCP tools", () => {
    const manifest = buildArdManifest();
    const publisher = new URL(siteOrigin).hostname;

    expect(manifest.specVersion).toBe("0.91");
    expect(manifest.host.identifier).toBe(siteOrigin);
    expect(manifest.entries.length).toBeGreaterThanOrEqual(5);

    const identifiers = new Set<string>();
    for (const entry of manifest.entries) {
      expect(entry.identifier.startsWith(`urn:air:${publisher}:`)).toBe(true);
      expect(identifiers.has(entry.identifier)).toBe(false);
      identifiers.add(entry.identifier);
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect("url" in entry !== "data" in entry).toBe(true);
      expect(entry.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(entry.representativeQueries.length).toBeLessThanOrEqual(5);
    }

    const serialized = JSON.stringify(manifest);
    expect(serialized).not.toContain("csugm.andhiki.tech");
    for (const tool of webMcpToolSchemas) {
      expect(serialized).toContain(tool.name);
    }
  });
});

describe("webMcpToolSchemas", () => {
  test("every tool defines a valid object JSON Schema with unique names", () => {
    const names = new Set<string>();
    for (const tool of webMcpToolSchemas) {
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.type).toBe("object");
      expect(typeof tool.inputSchema.properties).toBe("object");
    }
  });

  test("buildRoadmapToolUrl preserves roadmap answers and strips empty defaults", () => {
    expect(
      buildRoadmapToolUrl({
        kurikulum: "2026",
        minat: "Analisis Data",
        iup: "tidak",
        magang: "tidak",
        lulus: 7,
      }).url,
    ).toBe(
      `${siteOrigin}/roadmap?kurikulum=2026&minat=Analisis+Data&iup=tidak&magang=tidak&lulus=7&semesterPaparan=6`,
    );
    expect(buildRoadmapToolUrl({}).url).toBe(`${siteOrigin}/roadmap`);
  });
});
