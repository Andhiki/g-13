import { expect, it } from "bun:test";
import { searchLecturers } from "./lecturer-search";
const db = { courseId: "db", code: "CS101", nameId: "Basis Data", nameEn: "Database Systems" };
const alg = { courseId: "alg", code: "CS102", nameId: "Algoritma", nameEn: "Algorithms" };
const lecturers = [
  { name: "Afiahayati", courses: [db, alg] },
  { name: "Ahmad Ashari", courses: [alg] },
  { name: "No Reviews", courses: [] },
];
it("matches lecturer names and a course code or either language", () => {
  expect(searchLecturers(lecturers, "AFIA").map((p) => p.name)).toEqual(["Afiahayati"]);
  for (const query of ["basis data", "DATABASE SYSTEMS", "cs101"]) {
    expect(searchLecturers(lecturers, query)).toEqual([{ name: "Afiahayati", courses: [db] }]);
  }
  expect(searchLecturers(lecturers, "No Reviews").map((p) => p.name)).toEqual(["No Reviews"]);
});
it("combines names with course terms and retains only matching course summaries", () => {
  expect(searchLecturers(lecturers, "Afiahayati di basis data")).toEqual([
    { name: "Afiahayati", courses: [db] },
  ]);
  expect(searchLecturers(lecturers, "basdat")).toEqual([{ name: "Afiahayati", courses: [db] }]);
  expect(searchLecturers(lecturers, "Afiahayati di mata kuliah basis data")).toEqual([
    { name: "Afiahayati", courses: [db] },
  ]);
  expect(searchLecturers(lecturers, "Ahmad in algorithms").map((p) => p.name)).toEqual([
    "Ahmad Ashari",
  ]);
  expect(searchLecturers(lecturers, "Ahmad basis data")).toEqual([]);
  expect(searchLecturers(lecturers, "unknown")).toEqual([]);
  expect(searchLecturers(lecturers, " ")).toBe(lecturers);
  expect(lecturers[0].courses).toHaveLength(2);
});
