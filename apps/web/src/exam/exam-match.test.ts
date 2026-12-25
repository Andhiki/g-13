import { expect, test } from "bun:test";
import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import type { ExamCourseSummary } from "@/routes/_public/exam/-shared/contracts";
import { seededEdition } from "@/test/curricula";
import { EXCLUDED_EXAM_COURSE_IDS, EXPLICIT_EXAM_ALIASES, findExamCourse } from "./exam-match";

const sampleCatalog: ExamCourseSummary[] = [
  { id: "basis-data", name: "Basis Data" },
  { id: "deep-learning", name: "Deep Learning" },
  { id: "sistem-pengoperasian", name: "Sistem Pengoperasian" },
  { id: "kalkulus-dasar", name: "Kalkulus Dasar" },
  { id: "ventura", name: "Ventura Digiral dan Inovasi Bisnis" },
  { id: "tba", name: "Teori Bahasa & Otomata" },
  { id: "probstat", name: "Probabilitas dan Statistik" },
  { id: "dup-a", name: "Grafika Komputer" },
  { id: "dup-b", name: "grafika  komputer!" },
];

test("matches exact normalized Indonesian and English course titles", () => {
  expect(
    findExamCourse({ title: "  BASIS—DATA!  ", englishTitle: "Database" }, sampleCatalog)?.id,
  ).toBe("basis-data");
  expect(
    findExamCourse(
      { title: "Pembelajaran Mesin Mendalam", englishTitle: "Deep Learning" },
      sampleCatalog,
    )?.id,
  ).toBe("deep-learning");
});

test("returns the course when both titles normalize to the same exam folder", () => {
  expect(
    findExamCourse({ title: "Deep Learning", englishTitle: "deep-learning" }, sampleCatalog)?.id,
  ).toBe("deep-learning");
});

test("resolves verified explicit aliases for renamed, typoed, and punctuated titles", () => {
  expect(
    findExamCourse({ title: "Sistem Operasi", englishTitle: "Operating Systems" }, sampleCatalog)
      ?.id,
  ).toBe("sistem-pengoperasian");
  expect(
    findExamCourse(
      {
        title: "Ventura Digital dan Inovasi Bisnis",
        englishTitle: "Digital Venture and Business Innovation",
      },
      sampleCatalog,
    )?.id,
  ).toBe("ventura");
  expect(
    findExamCourse(
      { title: "Teori Bahasa dan Otomata", englishTitle: "Theory of Languages and Automata" },
      sampleCatalog,
    )?.id,
  ).toBe("tba");
  expect(
    findExamCourse(
      { title: "Probabilitas dan Statistika", englishTitle: "Probability and Statistics" },
      sampleCatalog,
    )?.id,
  ).toBe("probstat");
});

test("returns null for unmatched, blank, or missing alias target courses", () => {
  expect(
    findExamCourse(
      { title: "Pemrosesan Bahasa Alami", englishTitle: "Natural Language Processing" },
      sampleCatalog,
    ),
  ).toBeNull();
  expect(findExamCourse({ title: "   ", englishTitle: "---" }, sampleCatalog)).toBeNull();
  // Alias target "Pengantar Sistem Siber-Fisik" is absent from sampleCatalog.
  expect(
    findExamCourse(
      {
        title: "Internet of Things dan Aplikasinya",
        englishTitle: "Internet of Things and Applications",
      },
      sampleCatalog,
    ),
  ).toBeNull();
});

test("returns null when multiple distinct exam folders match ambiguously", () => {
  // Duplicate normalized names in catalog.
  expect(
    findExamCourse({ title: "Grafika Komputer", englishTitle: "Computer Graphics" }, sampleCatalog),
  ).toBeNull();
  // Title matches one folder while English title matches a different folder.
  expect(
    findExamCourse({ title: "Basis Data", englishTitle: "Deep Learning" }, sampleCatalog),
  ).toBeNull();
  // Two explicit aliases resolve to different folders.
  expect(
    findExamCourse({ title: "Sistem Operasi", englishTitle: "Kalkulus 1" }, sampleCatalog),
  ).toBeNull();
});

test("excludes broken catalog entries pointing to the wrong folder", () => {
  const broken: ExamCourseSummary = {
    id: "1BfLH5KnuvC_5oUADnPU1seHRYFPAADqe:Algoritma dan Struktur Data",
    name: "Algoritma dan Struktur Data",
  };
  expect(
    findExamCourse(
      { title: "Algoritma dan Struktur Data", englishTitle: "Algorithms and Data Structures" },
      [broken],
    ),
  ).toBeNull();
});

test("every explicit alias is normalized and targets a live non-excluded exam folder", () => {
  const activeNames = new Set(
    examCourses
      .filter((entry) => !EXCLUDED_EXAM_COURSE_IDS.has(entry.id))
      .map((entry) => entry.name),
  );
  for (const [aliasKey, targetName] of Object.entries(EXPLICIT_EXAM_ALIASES)) {
    expect(aliasKey, aliasKey).toBe(aliasKey.toLowerCase().trim().replaceAll(/\s+/g, " "));
    expect(activeNames.has(targetName), `${aliasKey} -> ${targetName}`).toBe(true);
  }
});

test("live curriculum matches resolve only to non-empty folders and skip ambiguous or broken courses", async () => {
  const papersById = new Map<string, number>();
  for (const entry of examCourses) {
    const detail = (await entry.load()).default;
    const count = detail.years.reduce((sum, year) => sum + year.papers.length, 0);
    papersById.set(entry.id, count);
  }

  for (const editionId of ["2021", "2026"] as const) {
    const edition = await seededEdition(editionId);
    let matchedCount = 0;
    for (const course of edition.curriculum.all) {
      const match = findExamCourse(course);
      if (!match) continue;
      matchedCount++;
      expect(EXCLUDED_EXAM_COURSE_IDS.has(match.id), `${editionId} ${course.title}`).toBe(false);
      expect(
        papersById.get(match.id) ?? 0,
        `${editionId} ${course.title} -> ${match.name}`,
      ).toBeGreaterThan(0);
    }
    expect(matchedCount).toBeGreaterThanOrEqual(45);

    for (const skippedTitle of [
      "Agama",
      "Algoritma dan Struktur Data",
      "Algoritma Terdistribusi dan Pemrograman Paralel",
    ]) {
      const skipped = edition.curriculum.all.find((course) => course.title === skippedTitle);
      expect(skipped, `${editionId} contains ${skippedTitle}`).toBeDefined();
      if (skipped) expect(findExamCourse(skipped), `${editionId} ${skippedTitle}`).toBeNull();
    }
  }

  const edition2021 = await seededEdition("2021");
  const auditAndForensic = edition2021.curriculum.all.find(
    (course) => course.title === "Audit dan Forensik Digital",
  );
  expect(auditAndForensic).toBeDefined();
  if (auditAndForensic) expect(findExamCourse(auditAndForensic)).toBeNull();
});
