import { describe, expect, test } from "bun:test";
import { loadMessages } from "@g13/i18n/messages";
import { seededEdition } from "@/test/curricula";
import { browseArchive, prepareCourseSearch } from "../exam/-shared/archive";
import type { ExamCourseSummary } from "../exam/-shared/contracts";
import {
  buildSearchResult,
  matchCourseHits,
  matchExamHits,
  matchLecturerHits,
  matchResourceHits,
} from "./search-index";
import type { ExamSearchMatcher, SearchLecturerEntry, SearchResourceEntry } from "./search-index";

const editions = [await seededEdition("2021"), await seededEdition("2026")];
const idExamMessages = await loadMessages("id", "exam");
const enExamMessages = await loadMessages("en", "exam");

const sampleLecturers: SearchLecturerEntry[] = [
  {
    id: "lect-afiahayati",
    name: "Afiahayati",
    reviewCount: 12,
    overallAverage: 4.5,
    courses: [
      { courseId: "db", code: "MII21-1201", nameId: "Basis Data", nameEn: "Database" },
      { courseId: "algo", code: "MII21-1202", nameId: "Algoritma", nameEn: "Algorithms" },
    ],
  },
  {
    id: "lect-ahmad",
    name: "Ahmad Ashari",
    reviewCount: 4,
    overallAverage: 4.2,
    courses: [
      { courseId: "os", code: "MII21-2201", nameId: "Sistem Operasi", nameEn: "Operating Systems" },
    ],
  },
  {
    id: "lect-data",
    name: "Siti Datawati",
    reviewCount: 2,
    overallAverage: 4.0,
    courses: [],
  },
  {
    id: "lect-budi",
    name: "Budi Santoso",
    reviewCount: 6,
    overallAverage: 3.9,
    courses: [{ courseId: "db2", code: "MII26-1205", nameId: "Basis Data", nameEn: "Database" }],
  },
];

const sampleExamCatalog: ExamCourseSummary[] = [
  { id: "exam-basis-data", name: "Basis Data" },
  { id: "exam-jarkom", name: "Jaringan Komputer" },
  { id: "exam-asd", name: "Algoritma dan Struktur Data" },
  { id: "exam-pengantar-data", name: "Data Sains" },
];

function createExamMatcher(language: "id" | "en"): ExamSearchMatcher {
  const displayMessages = language === "en" ? enExamMessages : idExamMessages;
  const namesById = new Map(
    sampleExamCatalog.map((course) => [course.id, displayMessages[course.name] ?? course.name]),
  );
  const searchIndex = prepareCourseSearch(
    sampleExamCatalog,
    (course) => enExamMessages[course.name] ?? course.name,
    language,
  );
  return (query) =>
    browseArchive({
      location: [],
      query,
      catalog: sampleExamCatalog,
      searchIndex,
      locale: language,
    }).entries.map((entry) => ({
      id: entry.id,
      name: namesById.get(entry.id) ?? entry.name,
    }));
}

const sampleResources: SearchResourceEntry[] = [
  {
    id: "res-db-guide",
    titleId: "Panduan Basis Data",
    titleEn: "Database Guide",
    descriptionId: "Catatan SQL dan normalisasi untuk semester awal.",
    descriptionEn: "SQL notes and normalization for early semesters.",
    url: "https://example.com/database",
  },
  {
    id: "res-algo",
    titleId: "Latihan Algoritma",
    titleEn: "Algorithm Practice",
    descriptionId: "Kumpulan soal struktur data dan analisis kompleksitas.",
    descriptionEn: "Problem sets covering data structures and complexity analysis.",
    url: "https://example.com/algorithms",
  },
  {
    id: "res-thesis",
    titleId: "Panduan Skripsi",
    titleEn: "Thesis Handbook",
    descriptionId: "Format penulisan tugas akhir dan referensi basis data akademik.",
    descriptionEn: "Final project formatting and academic database references.",
    url: "https://example.com/thesis",
  },
];

describe("buildSearchResult", () => {
  test("returns empty result for empty and whitespace queries", () => {
    for (const query of ["", "   ", "\t\n"]) {
      const result = buildSearchResult({
        query,
        language: "id",
        courses: { status: "ready", data: editions },
        topics: { status: "ready", data: [] },
        lecturers: { status: "ready", data: sampleLecturers },
        exams: { status: "ready", data: createExamMatcher("id") },
        resources: { status: "ready", data: sampleResources },
        faq: { status: "ready", data: [] },
      });
      expect(result).toEqual({
        groups: [],
        total: 0,
        loadingSources: [],
        failedSources: [],
      });
    }
  });

  test("groups healthy matches in fixed order across all four sources", () => {
    const result = buildSearchResult({
      query: "basis data",
      language: "id",
      courses: { status: "ready", data: editions },
      topics: { status: "ready", data: [] },
      lecturers: { status: "ready", data: sampleLecturers },
      exams: { status: "ready", data: createExamMatcher("id") },
      resources: { status: "ready", data: sampleResources },
      faq: { status: "ready", data: [] },
    });

    expect(result.groups.map((group) => group.id)).toEqual([
      "courses",
      "lecturers",
      "exams",
      "resources",
    ]);
    expect(result.loadingSources).toEqual([]);
    expect(result.failedSources).toEqual([]);
    expect(result.total).toBe(result.groups.reduce((sum, group) => sum + group.items.length, 0));
  });

  test("caps results per group and omits groups with zero matches", () => {
    const manyResources: SearchResourceEntry[] = Array.from({ length: 8 }, (_, index) => ({
      id: `res-${index}`,
      titleId: `Basis Data ${index}`,
      titleEn: `Database ${index}`,
      descriptionId: "Deskripsi",
      descriptionEn: "Description",
      url: `https://example.com/${index}`,
    }));

    const result = buildSearchResult({
      query: "basis data",
      language: "id",
      courses: { status: "ready", data: editions },
      topics: { status: "ready", data: [] },
      lecturers: { status: "ready", data: [] },
      exams: { status: "ready", data: createExamMatcher("id") },
      resources: { status: "ready", data: manyResources },
      faq: { status: "ready", data: [] },
      limitPerGroup: 3,
    });

    expect(result.groups.map((group) => group.id)).toEqual(["courses", "exams", "resources"]);
    for (const group of result.groups) {
      expect(group.items.length).toBeLessThanOrEqual(3);
    }
  });

  test("a short name finds courses, lecturers and exams alike", () => {
    const result = buildSearchResult({
      query: "basdat",
      language: "en",
      courses: { status: "ready", data: editions },
      topics: { status: "ready", data: [] },
      lecturers: { status: "ready", data: sampleLecturers },
      exams: { status: "ready", data: createExamMatcher("en") },
      resources: { status: "ready", data: sampleResources },
      faq: { status: "ready", data: [] },
    });
    expect(result.groups.map((group) => group.id)).toEqual(["courses", "lecturers", "exams"]);
    expect(matchCourseHits(editions, "basdat", 2).map((hit) => hit.course.title)).toEqual([
      "Basis Data",
      "Basis Data",
    ]);
  });

  test("returns zero matches when all healthy sources have no hits", () => {
    const result = buildSearchResult({
      query: "zzzz-tidak-ada",
      language: "en",
      courses: { status: "ready", data: editions },
      topics: { status: "ready", data: [] },
      lecturers: { status: "ready", data: sampleLecturers },
      exams: { status: "ready", data: createExamMatcher("en") },
      resources: { status: "ready", data: sampleResources },
      faq: { status: "ready", data: [] },
    });

    expect(result).toEqual({
      groups: [],
      total: 0,
      loadingSources: [],
      failedSources: [],
    });
  });

  test("keeps healthy results when one or more sources fail", () => {
    const result = buildSearchResult({
      query: "basis data",
      language: "id",
      courses: { status: "error" },
      topics: { status: "ready", data: [] },
      lecturers: { status: "ready", data: sampleLecturers },
      exams: { status: "error" },
      resources: { status: "ready", data: sampleResources },
      faq: { status: "ready", data: [] },
    });

    expect(result.groups.map((group) => group.id)).toEqual(["lecturers", "resources"]);
    expect(result.failedSources).toEqual(["courses", "exams"]);
    expect(result.loadingSources).toEqual([]);
    expect(result.total).toBeGreaterThan(0);
  });

  test("reports all failed sources when every source errors", () => {
    const result = buildSearchResult({
      query: "basis data",
      language: "id",
      courses: { status: "error" },
      topics: { status: "ready", data: [] },
      lecturers: { status: "error" },
      exams: { status: "error" },
      resources: { status: "error" },
      faq: { status: "error" },
    });

    expect(result.groups).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.failedSources).toEqual(["courses", "lecturers", "exams", "resources", "faq"]);
  });

  test("surfaces loading sources alongside already-ready matches", () => {
    const result = buildSearchResult({
      query: "database",
      language: "en",
      courses: { status: "ready", data: editions },
      topics: { status: "ready", data: [] },
      lecturers: { status: "loading" },
      exams: { status: "loading" },
      resources: { status: "ready", data: sampleResources },
      faq: { status: "ready", data: [] },
    });

    expect(result.groups.map((group) => group.id)).toEqual(["courses", "resources"]);
    expect(result.loadingSources).toEqual(["lecturers", "exams"]);
    expect(result.failedSources).toEqual([]);
  });
});

describe("source matching and ranking", () => {
  test("courses match ID/EN titles and codes across editions, preferring better rank then newer edition", () => {
    const hits = matchCourseHits(editions, "algoritma dan struktur data", 10);
    expect(hits[0]?.editionId).toBe("2026");
    expect(hits[0]?.course.title).toBe("Algoritma dan Struktur Data");
    expect(hits.some((hit) => hit.editionId === "2021")).toBe(true);

    const englishHits = matchCourseHits(editions, "data structures", 5);
    expect(englishHits[0]?.course.title).toBe("Algoritma dan Struktur Data");

    const codeHits = matchCourseHits(editions, "mii21-1203", 5);
    expect(codeHits[0]?.editionId).toBe("2021");
    expect(codeHits[0]?.course.code).toBe("MII21-1203");

    const osHits = matchCourseHits(editions, "sistem operasi", 5);
    expect(osHits[0]?.course.title).toBe("Sistem Operasi");
    const lastRankHit = osHits.findIndex(
      (hit) => hit.course.title === "Praktikum Sistem Komputer dan Jaringan",
    );
    expect(lastRankHit === -1 || lastRankHit > 0).toBe(true);
  });

  test("lecturers rank direct name matches ahead of course matches and support ID/EN queries", () => {
    const byName = matchLecturerHits(sampleLecturers, "afiahayati", "id");
    expect(byName.map((hit) => hit.id)).toEqual(["lect-afiahayati"]);

    const byIndonesianCourse = matchLecturerHits(sampleLecturers, "basis data", "id");
    expect(byIndonesianCourse.map((hit) => hit.id)).toEqual(["lect-afiahayati", "lect-budi"]);

    const byEnglishCourse = matchLecturerHits(sampleLecturers, "operating systems", "en");
    expect(byEnglishCourse.map((hit) => hit.id)).toEqual(["lect-ahmad"]);

    const nameVsSubstring = matchLecturerHits(
      [
        {
          id: "lect-course-only",
          name: "Zara",
          reviewCount: 50,
          overallAverage: 5,
          courses: [{ courseId: "d1", code: "CS1", nameId: "Data", nameEn: "Data" }],
        },
        {
          id: "lect-exact",
          name: "Data",
          reviewCount: 1,
          overallAverage: 4,
          courses: [],
        },
        {
          id: "lect-prefix",
          name: "Data Pratama",
          reviewCount: 2,
          overallAverage: 4,
          courses: [],
        },
      ],
      "data",
      "id",
    );
    expect(nameVsSubstring.map((hit) => hit.id)).toEqual([
      "lect-exact",
      "lect-prefix",
      "lect-course-only",
    ]);
  });

  test("exam archive matches Indonesian, English, alias, and typo queries and localizes labels", () => {
    const idMatcher = createExamMatcher("id");
    const enMatcher = createExamMatcher("en");

    expect(matchExamHits(idMatcher, "database")).toEqual([
      { kind: "exam", key: "exam:exam-basis-data", id: "exam-basis-data", name: "Basis Data" },
    ]);
    expect(matchExamHits(enMatcher, "basis data")).toEqual([
      { kind: "exam", key: "exam:exam-basis-data", id: "exam-basis-data", name: "Database" },
    ]);
    expect(matchExamHits(idMatcher, "basdat")[0]?.id).toBe("exam-basis-data");
    expect(matchExamHits(enMatcher, "bais data")[0]?.id).toBe("exam-basis-data");
    expect(matchExamHits(enMatcher, "computer network")[0]?.name).toBe("Computer Network");
  });

  test("resources match ID/EN titles and descriptions and rank title hits above description hits", () => {
    const idHits = matchResourceHits(sampleResources, "basis data", "id");
    expect(idHits.map((hit) => hit.id)).toEqual(["res-db-guide", "res-thesis"]);

    const enHits = matchResourceHits(sampleResources, "database", "en");
    expect(enHits.map((hit) => hit.id)).toEqual(["res-db-guide", "res-thesis"]);

    const descHits = matchResourceHits(sampleResources, "complexity analysis", "en");
    expect(descHits.map((hit) => hit.id)).toEqual(["res-algo"]);
  });
});
