import { describe, expect, test } from "bun:test";
import { Schema } from "effect";
import { CurriculumCourseId, CurriculumId } from "@g13/domain/curricula";
import type { CurriculumEdition } from "@g13/domain/curricula";
import { siteOrigin } from "./site";
import { buildHomeHead, noIndexPageHead, ogLocale, publicPageHead, rootSeoHead } from "./head";

const curriculumId = Schema.decodeSync(CurriculumId);
const courseId = Schema.decodeSync(CurriculumCourseId);

function parseJson(value: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new TypeError("Expected JSON object");
  }
  return Object.fromEntries(Object.entries(parsed));
}

const idMessages = {
  "Everything CS UGM": "Semua tentang Ilkom UGM",
  "Everything CS UGM: Curriculum, Roadmap & Exam Archive":
    "Semua tentang Ilkom UGM: Kurikulum, Prasyarat & Arsip Soal",
  "Explore the 2021 and 2026 UGM Computer Science curricula: course prerequisites, syllabi, study roadmaps, exam archives, lecturer reviews, and alumni.":
    "Panduan kurikulum Ilmu Komputer UGM 2021 dan 2026: peta prasyarat mata kuliah, silabus, roadmap studi, arsip soal UTS/UAS, review dosen, dan alumni.",
  "Everything CS UGM preview — curriculum map, prerequisites, roadmap, and exam archive":
    "Pratinjau Semua tentang Ilkom UGM — peta kurikulum, prasyarat, roadmap, dan arsip ujian",
  "{{code}} {{name}} (Curriculum {{edition}})": "{{code}} {{name}} (Kurikulum {{edition}})",
  "{{name}} (Curriculum {{edition}})": "{{name}} (Kurikulum {{edition}})",
  "Course details for {{code}} {{name}} in the {{edition}} UGM Computer Science curriculum: {{credits}} SKS, prerequisites, and syllabus.":
    "Detail mata kuliah {{code}} {{name}} pada kurikulum {{edition}} Ilmu Komputer UGM: {{credits}} SKS, prasyarat, dan silabus.",
  "Course details for {{name}} in the {{edition}} UGM Computer Science curriculum: prerequisites and syllabus.":
    "Detail mata kuliah {{name}} pada kurikulum {{edition}} Ilmu Komputer UGM: prasyarat dan silabus.",
};

const sampleEdition: CurriculumEdition = {
  curriculum: {
    id: curriculumId("2026"),
    edition: "2026",
    all: [
      {
        id: courseId("C1"),
        code: "MII-1001",
        title: "Pemrograman",
        englishTitle: "Programming",
        placements: [
          {
            section: "core",
            label: "Wajib",
            group: "",
            groupKind: "none",
            semester: 1,
            semesterLabel: "1",
            credits: 3,
            prerequisiteRaw: "",
            printedPage: 1,
            pdfPage: 1,
          },
        ],
      },
      {
        id: courseId("C2"),
        code: "MII-2001",
        title: "Struktur Data",
        englishTitle: "Data Structures",
        placements: [
          {
            section: "core",
            label: "Wajib",
            group: "",
            groupKind: "none",
            semester: 2,
            semesterLabel: "2",
            credits: 3,
            prerequisiteRaw: "MII-1001",
            printedPage: 2,
            pdfPage: 2,
          },
        ],
      },
    ],
    core: [],
    electives: [],
    groups: [],
    requiredCredits: 144,
    totalCredits: 144,
    summary: "",
    sourceTitle: "",
    sourceUrl: null,
    readingNotes: [],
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
  relations: [{ source: courseId("C1"), target: courseId("C2"), timing: "before" }],
};

describe("rootSeoHead", () => {
  test("sets localized OG metadata, Twitter card, PNG icons, manifest, and site JSON-LD", () => {
    const head = rootSeoHead({ language: "id", common: idMessages });
    expect(head.meta.find((m) => "title" in m)?.title).toBe(
      "Semua tentang Ilkom UGM: Kurikulum, Prasyarat & Arsip Soal",
    );
    expect(head.meta.find((m) => m.property === "og:locale")?.content).toBe("id_ID");
    expect(head.meta.find((m) => m.property === "og:locale:alternate")?.content).toBe("en_US");
    expect(head.meta.find((m) => m.property === "og:image")?.content).toBe(
      `${siteOrigin}/social-preview.png`,
    );
    expect(head.meta.find((m) => m.property === "og:image:width")?.content).toBe("1895");
    expect(head.meta.find((m) => m.property === "og:image:height")?.content).toBe("1174");
    expect(head.meta.find((m) => m.name === "twitter:card")?.content).toBe("summary_large_image");
    expect(head.links.some((l) => l.rel === "canonical")).toBe(false);
    expect(head.links.some((l) => l.rel === "manifest" && l.href === "/site.webmanifest")).toBe(
      true,
    );
    expect(
      head.links.some((l) => l.rel === "apple-touch-icon" && l.href === "/apple-touch-icon.png"),
    ).toBe(true);
    expect(head.scripts.length).toBe(1);
    const parsed = parseJson(head.scripts[0].children);
    const graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
    expect(graph.map((node: { "@type": string }) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "SiteNavigationElement",
      "SiteNavigationElement",
      "SiteNavigationElement",
      "SiteNavigationElement",
      "SiteNavigationElement",
      "SiteNavigationElement",
    ]);
  });

  test("flips og:locale for English", () => {
    expect(ogLocale("en")).toEqual({ locale: "en_US", alternate: "id_ID" });
  });
});

describe("publicPageHead", () => {
  test("sets canonical and og:url to canonicalUrl with no trailing slash", () => {
    const head = publicPageHead({
      pathname: "/faq/",
      title: "FAQ Akademik · Semua tentang Ilkom UGM",
      description: "Deskripsi FAQ",
      common: idMessages,
      breadcrumbs: [
        { name: "Beranda", url: `${siteOrigin}/` },
        { name: "FAQ Akademik", url: `${siteOrigin}/faq` },
      ],
    });
    expect(head.links).toEqual([{ rel: "canonical", href: `${siteOrigin}/faq` }]);
    expect(head.meta.find((m) => m.property === "og:url")?.content).toBe(`${siteOrigin}/faq`);
    expect(head.scripts?.length).toBe(1);
    expect(parseJson(head.scripts![0].children)["@type"]).toBe("BreadcrumbList");
  });
});

describe("buildHomeHead", () => {
  test("builds course title, description, canonical URL, and Course JSON-LD for ?mk=", () => {
    const head = buildHomeHead({
      language: "id",
      common: idMessages,
      edition: sampleEdition,
      course: sampleEdition.curriculum.all[1],
    });
    expect(head.meta.find((m) => "title" in m)?.title).toBe(
      "MII-2001 Struktur Data (Kurikulum 2026) · Semua tentang Ilkom UGM",
    );
    expect(head.links).toEqual([{ rel: "canonical", href: `${siteOrigin}/?kurikulum=2026&mk=C2` }]);
    const courseJsonLd = parseJson(head.scripts![0].children);
    expect(courseJsonLd["@type"]).toBe("Course");
    expect(courseJsonLd.courseCode).toBe("MII-2001");
    expect(courseJsonLd.name).toBe("Struktur Data");
    expect(courseJsonLd.numberOfCredits).toBe(3);
    expect(courseJsonLd.coursePrerequisites).toEqual(["Pemrograman"]);
  });

  test("drops unknown mk and unknown kurikulum from canonical URL", () => {
    const unknownCourse = buildHomeHead({
      language: "id",
      common: idMessages,
      search: { mk: "anything" },
      edition: sampleEdition,
      course: undefined,
    });
    expect(unknownCourse.links).toEqual([{ rel: "canonical", href: `${siteOrigin}/` }]);

    const unknownEdition = buildHomeHead({
      language: "id",
      common: idMessages,
      search: { kurikulum: "9999", mk: "anything" },
      edition: sampleEdition,
      course: undefined,
    });
    expect(unknownEdition.links).toEqual([{ rel: "canonical", href: `${siteOrigin}/` }]);

    const validEdition = buildHomeHead({
      language: "id",
      common: idMessages,
      search: { kurikulum: "2026", mk: "unknown" },
      edition: sampleEdition,
      course: undefined,
    });
    expect(validEdition.links).toEqual([
      { rel: "canonical", href: `${siteOrigin}/?kurikulum=2026` },
    ]);
  });
});

describe("noIndexPageHead", () => {
  test("adds noindex, nofollow robots directive", () => {
    const head = noIndexPageHead("Moderasi", idMessages);
    expect(head.meta.find((m) => m.name === "robots")?.content).toBe("noindex, nofollow");
    expect(head.meta.find((m) => "title" in m)?.title).toBe("Moderasi · Semua tentang Ilkom UGM");
  });
});
