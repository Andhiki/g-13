import { expect, test } from "bun:test";
import { browseArchive, loadExamCourse, paperLinks, resolveArchive } from "./archive";
import { folderSearch, validateArchiveSearch } from "./search";
import type { ArchiveSearch } from "./search";
import { examCourses } from "./catalog";
import type { ArchiveLocation, ExamCourse, ExamCourseEntry, ExamPaper } from "./contracts";

const catalog = [
  {
    id: "basis-data",
    name: "Basis Data",
    sourceFolderId: "basis-data",
    years: [
      { name: "2023", createdAt: null, papers: [] },
      {
        name: "2024",
        createdAt: null,
        papers: [
          {
            id: "pdf-id",
            name: "UTS Basis Data.pdf",
            exam: "UTS",
            mimeType: "application/pdf",
            createdAt: null,
            sourceFolderId: "uts-source",
          },
        ],
      },
      { name: "Tanpa tahun", createdAt: null, papers: [] },
    ],
  },
  { id: "agama", name: "Agama Hindu", sourceFolderId: "agama", years: [] },
] satisfies ExamCourse[];

const opened = (id: string | undefined) => catalog.find((course) => course.id === id) ?? null;
const open = (location: ArchiveLocation) => ({ catalog, location, course: opened(location[0]) });
const resolve = (search: ArchiveSearch) => resolveArchive(search, opened(search.course));

test("course search ignores years and filenames and preserves empty courses", () => {
  expect(browseArchive(open([])).entries.map((entry) => entry.name)).toEqual([
    "Agama Hindu",
    "Basis Data",
  ]);
  expect(
    browseArchive({ ...open([]), query: "  BASIS  " }).entries.map((entry) => entry.id),
  ).toEqual(["basis-data"]);
  expect(browseArchive({ ...open([]), query: "UTS" }).entries).toEqual([]);
  expect(browseArchive({ ...open([]), query: "2024" }).entries).toEqual([]);
  expect(browseArchive(open(["agama"])).entries).toEqual([]);
});

test("course search handles punctuation, word order, and typos", () => {
  for (const query of ["basis-data", "data basis", "bais data", "basiss data", "baiss data"]) {
    expect(browseArchive({ ...open([]), query }).entries.map((entry) => entry.id)).toEqual([
      "basis-data",
    ]);
  }
  expect(browseArchive({ ...open([]), query: "---" }).entries).toEqual([]);
});

test("course search ranks close matches and supports aliases and incomplete typos", () => {
  const courses = [
    ...catalog,
    {
      id: "other",
      name: "Pengantar Basis Data",
      sourceFolderId: "other",
      years: [],
    },
    {
      id: "algorithm",
      name: "Algoritma Genetika",
      sourceFolderId: "algorithm",
      years: [],
    },
    {
      id: "ambiguous",
      name: "Data Dasar",
      sourceFolderId: "ambiguous",
      years: [],
    },
  ];
  const results = (query: string) =>
    browseArchive({ catalog: courses, location: [], query }).entries.map((entry) => entry.id);
  expect(results("basis data")).toEqual(["basis-data", "other"]);
  expect(results("basdat")).toEqual(["basis-data", "other"]);
  expect(results("algorim")).toEqual(["algorithm"]);
  expect(results("da data")).toEqual(["ambiguous"]);
  expect(results("xx")).toEqual([]);
});

test("the live archive finds folders by short name, curriculum title and paper wording", () => {
  const names = (query: string) =>
    browseArchive({ location: [], query }).entries.map((entry) => entry.name);
  for (const [query, name] of [
    ["jarkom", "Jaringan Komputer"],
    ["sisop", "Sistem Pengoperasian"],
    ["sistem operasi", "Sistem Pengoperasian"],
    ["rpl", "Metode Rekayasa Perangkat Lunak"],
    ["matdis", "Matematika Diskrit"],
    ["alpro", "Pemrograman 1"],
    ["aljabar linier fundamental", "Aljabar Vektor dan Matriks"],
    ["UAS jarkom 2023", "Jaringan Komputer"],
    ["soal basdat", "Basis Data"],
  ]) {
    expect(names(query)[0], query).toBe(name);
  }
  // One course today, two folders in the archive.
  expect(names("probstat")).toEqual(["Pengantar Statistika", "Probabilitas dan Statistik"]);
  // The folder named after the course holds another one's papers, so the list leaves it out.
  // "basdat" holds the letters of "asd", but it is another course too.
  expect(names("struktur data").slice(0, 2)).toEqual(["Algoritma Lanjut", "Pemrograman 2"]);
  expect(names("asd")).toEqual(["Algoritma Lanjut", "Pemrograman 2", "Praktikum"]);
  expect(names("praktikum basdat")).toEqual(["Praktikum"]);
});

test("a course lists its papers of every year at once, newest year and UTS first", () => {
  const paper = (name: string, exam: ExamPaper["exam"]): ExamPaper => ({
    id: name,
    name,
    exam,
    mimeType: "application/pdf",
    createdAt: null,
    sourceFolderId: "source",
  });
  const course: ExamCourse = {
    id: "basis-data",
    name: "Basis Data",
    sourceFolderId: "basis-data",
    years: [
      { name: "Tanpa tahun", createdAt: null, papers: [paper("kuis", null)] },
      { name: "2022", createdAt: null, papers: [] },
      { name: "2023", createdAt: null, papers: [paper("b", "UAS")] },
      {
        name: "2024",
        createdAt: null,
        papers: [paper("a", "UAS"), paper("c10", "UTS"), paper("c9", "UTS")],
      },
    ],
  };
  const list = (exam: ExamPaper["exam"]) =>
    browseArchive({ location: [course.id], course, exam, query: "no match" }).years.map(
      ({ name, papers }) => [name, ...papers.map((entry) => entry.name)],
    );
  expect(list(null)).toEqual([
    ["2024", "c9", "c10", "a"],
    ["2023", "b"],
    ["Tanpa tahun", "kuis"],
  ]);
  expect(list("UTS")).toEqual([["2024", "c9", "c10"]]);
  expect(list("UAS")).toEqual([
    ["2024", "a"],
    ["2023", "b"],
  ]);
  // The loaded course stays in its own order.
  expect(course.years[0].name).toBe("Tanpa tahun");
});

test("a paper opens on Drive and a course leads back to the root", () => {
  expect(paperLinks(catalog[0].years[1].papers[0])).toEqual({
    preview: "https://drive.google.com/file/d/pdf-id/preview",
    drive: "https://drive.google.com/file/d/pdf-id/view",
    download: "https://drive.google.com/uc?export=download&id=pdf-id",
  });
  expect(browseArchive(open(["basis-data"])).breadcrumbs).toEqual([
    { name: "Exam archive", location: [] },
    { name: "Basis Data", location: ["basis-data"] },
  ]);
  expect(browseArchive(open(["agama"])).years).toEqual([]);
  expect(browseArchive(open([])).breadcrumbs).toHaveLength(1);
});

test("URL validation drops malformed input and resolves papers only inside the requested folder", () => {
  expect(validateArchiveSearch({ course: {}, year: [2024], file: { id: "pdf-id" } })).toEqual({
    course: undefined,
    year: undefined,
    file: undefined,
  });
  expect(
    validateArchiveSearch({ course: "basis-data", year: 2024, file: "https://example.com" }),
  ).toEqual({ course: "basis-data", year: "2024", file: undefined });
  const search = validateArchiveSearch({ course: "basis-data", year: 2024, file: "pdf-id" });
  const resolved = resolve(search);
  expect(resolved).toMatchObject({ location: ["basis-data"], year: "2024" });
  expect(resolved.paper?.id).toBe("pdf-id");
  expect(folderSearch(resolved.location)).toEqual({ course: "basis-data" });
  // Links to a year folder, from before a course showed every year, still know their year.
  expect(resolve({ course: "basis-data", year: "2023" })).toEqual({
    location: ["basis-data"],
    year: "2023",
    paper: null,
  });
  expect(resolve({ ...search, course: "agama" })).toEqual({
    location: ["agama"],
    year: null,
    paper: null,
  });
  expect(resolve({ ...search, year: "2023" }).paper).toBeNull();
  expect(resolve({ ...search, course: "missing" })).toEqual({
    location: [],
    year: null,
    paper: null,
  });
  expect(resolve({ ...search, file: "missing" })).toEqual({
    location: ["basis-data"],
    year: "2024",
    paper: null,
  });
});

test("a course's paper metadata loads on demand and an unopened course stays a summary", async () => {
  let loads = 0;
  const entries: ExamCourseEntry[] = catalog.map(({ sourceFolderId, years, ...summary }) => ({
    ...summary,
    load: async () => {
      loads++;
      return { default: { sourceFolderId, years } };
    },
  }));
  expect(browseArchive({ catalog: entries, location: [] }).entries).toHaveLength(2);
  expect(loads).toBe(0);
  expect(await loadExamCourse("basis-data", entries)).toEqual(catalog[0]);
  expect(await loadExamCourse("missing", entries)).toBeNull();
  expect(await loadExamCourse(undefined, entries)).toBeNull();
  expect(loads).toBe(1);
  // A course folder whose metadata has not loaded falls back to the root.
  expect(browseArchive({ catalog, location: ["basis-data"] }).breadcrumbs).toHaveLength(1);
  expect(resolveArchive({ course: "basis-data", year: "2024" }, null).location).toEqual([]);
});

test("every paper in the live catalog opens from its own link", async () => {
  let papers = 0;
  for (const { id } of examCourses) {
    const course = await loadExamCourse(id);
    if (!course) throw new Error(`Missing course ${id}`);
    for (const year of course.years) {
      for (const paper of year.papers) {
        const link = validateArchiveSearch({ course: id, year: year.name, file: paper.id });
        // The same object, so a repeated year or file ID cannot open another paper instead.
        expect(resolveArchive(link, course).paper, `${course.name} ${year.name}`).toBe(paper);
        papers++;
      }
    }
  }
  expect(papers).toBeGreaterThan(0);
});
