import { expect, test } from "bun:test";
import { seededEdition } from "@/test/curricula";
import { searchCourses } from "./course-utils";

const editions = {
  "2021": (await seededEdition("2021")).curriculum.all,
  "2026": (await seededEdition("2026")).curriculum.all,
};
const titles = (edition: keyof typeof editions, query: string) =>
  searchCourses(editions[edition], query).map((course) => course.title);

test("title words match in any order and without the words between them", () => {
  for (const query of ["algoritma struktur data", "struktur data algoritma", "data structures"]) {
    expect(titles("2026", query)[0], query).toBe("Algoritma dan Struktur Data");
  }
});

test("courses named after the query come before courses that only require it", () => {
  const results = titles("2021", "sistem operasi");
  expect(results[0]).toBe("Sistem Operasi");
  expect(results).toContain("Praktikum Sistem Komputer dan Jaringan");
});

test("a short query finds words that start with it before words that contain it", () => {
  const results = titles("2026", "ai");
  expect(results[0]).toBe("Pemasaran dan Pelanggan berbasis AI");
  expect(results).toContain("Sains dan Inovasi");
});

test("a full or partial code finds its course first", () => {
  expect(searchCourses(editions["2021"], "mii21-1203")[0]?.code).toBe("MII21-1203");
  expect(searchCourses(editions["2021"], " MII21-12 ")[0]?.code).toStartWith("MII21-12");
});

test("a blank or unknown query finds nothing", () => {
  expect(titles("2026", "  ")).toEqual([]);
  expect(titles("2026", "tidak ada")).toEqual([]);
});
