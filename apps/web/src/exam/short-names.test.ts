import { expect, test } from "bun:test";
import { examCourses } from "@/routes/_public/exam/-shared/catalog";
import { seededEdition } from "@/test/curricula";
import {
  normalizeCourseName,
  otherCourseNames,
  shortNameRows,
  titlesByShortName,
} from "@/courses/short-names";

test("every short name credited to the archive appears in a paper's file name", async () => {
  let fileNames = "";
  for (const entry of examCourses) {
    for (const year of (await entry.load()).default.years) {
      for (const paper of year.papers) fileNames += ` ${normalizeCourseName(paper.name)} \n`;
    }
  }
  for (const { titles, archive = [] } of shortNameRows) {
    for (const short of archive) {
      // Lab papers put a "P" and sometimes a number around the course: "PASD2", "PBasdat".
      expect(fileNames, `${titles[0]}: ${short}`).toMatch(new RegExp(` p?${short}\\d? `));
    }
  }
});

test("every row names a curriculum course or an archive folder, except one field of study", async () => {
  const names = new Set(examCourses.map((entry) => normalizeCourseName(entry.name)));
  for (const edition of ["2021", "2026"] as const) {
    for (const course of (await seededEdition(edition)).curriculum.all) {
      names.add(normalizeCourseName(course.title));
    }
  }
  const unknown = shortNameRows
    .flatMap((row) => row.titles)
    .filter((title) => !names.has(normalizeCourseName(title)));
  expect(unknown).toEqual(["Rekayasa Perangkat Lunak"]);
});

test("a course knows its own other names apart from those of the courses it mentions", () => {
  const database = otherCourseNames(["Basis Data", "Database"]);
  expect(database.names).toEqual(["basdat"]);
  const lab = otherCourseNames(["Praktikum Basis Data", "Database Laboratory"]);
  expect(lab.names).toEqual(["pbasdat"]);
  expect(lab.mentions).toContain("basdat");
  expect(otherCourseNames(["Tidak Ada", "Missing"])).toEqual({ names: [], mentions: [] });
});

test("titles are found by the start of a short name, never by a single letter", () => {
  expect(titlesByShortName(" Jark ")).toEqual(["jaringan komputer"]);
  expect(titlesByShortName("sp")).toContain("sistem operasi");
  expect(titlesByShortName("j")).toEqual([]);
  expect(titlesByShortName("")).toEqual([]);
});
