import { expect, test } from "bun:test";
import { normalizeCourseName } from "@/courses/short-names";
import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import type { ExamCourseSummary } from "@/routes/_public/exam/-shared/contracts";
import { seededEdition } from "@/test/curricula";
import {
  EXAM_FOLDERS_BY_TITLE,
  EXCLUDED_EXAM_COURSE_IDS,
  examFolderTitles,
  findExamCourses,
} from "./exam-match";

const sampleCatalog: ExamCourseSummary[] = [
  { id: "basis-data", name: "Basis Data" },
  { id: "jst", name: "Jaringan Syaraf Tiruan" },
  { id: "deep-learning", name: "Deep Learning" },
  { id: "sistem-pengoperasian", name: "Sistem Pengoperasian" },
];
const ids = (title: string, englishTitle: string, catalog = sampleCatalog) =>
  findExamCourses({ title, englishTitle }, catalog).map((entry) => entry.id);

const editions = {
  "2021": (await seededEdition("2021")).curriculum.all,
  "2026": (await seededEdition("2026")).curriculum.all,
};
const folders = (edition: keyof typeof editions, title: string) => {
  const course = editions[edition].find((item) => item.title === title);
  if (!course) throw new Error(`Missing ${edition} ${title}`);
  return findExamCourses(course).map((entry) => entry.name);
};

test("matches folder names in either language, ignoring case and punctuation", () => {
  expect(ids("  BASIS—DATA!  ", "Database")).toEqual(["basis-data"]);
  expect(ids("deep learning", "Deep-Learning")).toEqual(["deep-learning"]);
});

test("lists the folder with the course's own name before its older ones", () => {
  expect(ids("Pembelajaran Mesin Mendalam", "Deep Learning")).toEqual(["deep-learning", "jst"]);
  expect(ids("Sistem Operasi", "Operating Systems")).toEqual(["sistem-pengoperasian"]);
});

test("returns nothing for unmatched or blank titles and for folders the catalog lacks", () => {
  expect(ids("Pemrosesan Bahasa Alami", "Natural Language Processing")).toEqual([]);
  expect(ids("   ", "---")).toEqual([]);
  expect(ids("Pemrograman", "Programming")).toEqual([]);
});

test("never offers a folder that points to another course's papers", () => {
  const [id] = EXCLUDED_EXAM_COURSE_IDS;
  const broken = { id, name: "Algoritma dan Struktur Data" };
  expect(ids("Algoritma dan Struktur Data", "Algorithms and Data Structures", [broken])).toEqual(
    [],
  );
});

test("every listed title and folder exists", () => {
  const titles = new Set(
    Object.values(editions)
      .flat()
      .map((course) => normalizeCourseName(course.title)),
  );
  const names = new Set(
    examCourses
      .filter((entry) => !EXCLUDED_EXAM_COURSE_IDS.has(entry.id))
      .map((entry) => entry.name),
  );
  for (const [title, targets] of Object.entries(EXAM_FOLDERS_BY_TITLE)) {
    expect(titles.has(title), title).toBe(true);
    for (const target of targets) {
      expect(names.has(target), `${title} -> ${target}`).toBe(true);
      expect(normalizeCourseName(target), `${title} needs no entry`).not.toBe(title);
      expect(examFolderTitles(target)).toContain(title);
    }
  }
});

test("renamed, split and lab courses find every folder that holds their papers", () => {
  for (const edition of ["2021", "2026"] as const) {
    expect(folders(edition, "Algoritma dan Struktur Data")).toEqual([
      "Pemrograman 2",
      "Algoritma Lanjut",
    ]);
    expect(folders(edition, "Metode Rekayasa Perangkat Lunak")).toEqual([
      "Metode Rekayasa Perangkat Lunak",
      "Pengembangan Perangkat Lunak",
    ]);
    expect(folders(edition, "Praktikum Basis Data")).toEqual(["Praktikum"]);
  }
  expect(folders("2026", "Manajemen Proyek")).toEqual(["Project Management"]);
  expect(folders("2021", "Integral dan Persamaan Diferensial")).toHaveLength(3);
});

test("every match in the live curricula has papers", async () => {
  const papers = new Map<string, number>();
  for (const entry of examCourses) {
    const { years } = (await entry.load()).default;
    papers.set(
      entry.id,
      years.reduce((sum, year) => sum + year.papers.length, 0),
    );
  }
  for (const [edition, courses] of Object.entries(editions)) {
    const matched = courses.filter((course) => findExamCourses(course).length > 0);
    expect(matched.length, edition).toBeGreaterThanOrEqual(55);
    for (const match of matched.flatMap((course) => findExamCourses(course))) {
      expect(papers.get(match.id) ?? 0, `${edition} ${match.name}`).toBeGreaterThan(0);
    }
  }
});
