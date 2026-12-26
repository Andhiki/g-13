import { expect, test } from "bun:test";
import { CurriculumCourseId } from "@g13/domain/curricula";
import type { CurriculumCourse } from "@g13/domain/curricula";
import { seededEdition } from "@/test/curricula";
import { uncoveredPrerequisiteText } from "./prerequisite-text";

const { curriculum } = await seededEdition("2021");
const [template] = curriculum.core;
const [placement] = template?.placements ?? [];
if (!template || !placement) throw new Error("The 2021 edition has a placed core course.");

const course = (id: string, title: string, ...prerequisites: string[]): CurriculumCourse => ({
  ...template,
  id: CurriculumCourseId.make(id),
  title,
  placements: (prerequisites.length ? prerequisites : ["-"]).map((prerequisiteRaw) => ({
    ...placement,
    prerequisiteRaw,
  })),
});
const algebra = course("algebra", "Aljabar Vektor");
const calculus = course("calculus", "Kalkulus I");
const uncovered = (target: CurriculumCourse, linked: string[], others = [algebra, calculus]) =>
  uncoveredPrerequisiteText(target, [target, ...others], new Set(linked));

test("a printed prerequisite stays visible until its course is linked", () => {
  const target = course("target", "Metode Numerik", "Kalkulus I, Aljabar Vektor");
  expect(uncovered(target, [])).toEqual(["Kalkulus I", "Aljabar Vektor"]);
  expect(uncovered(target, ["calculus"])).toEqual(["Aljabar Vektor"]);
  expect(uncovered(target, ["calculus", "algebra"])).toEqual([]);
});

test("semester numbers, stars, case, accents and separators still match the linked course", () => {
  const target = course("target", "Metode Numerik", "KALKULUS  I (1)*; Áljabar Vektor.\n-");
  expect(uncovered(target, ["calculus", "algebra"])).toEqual([]);
});

test("names the tables shorten or print in English match the linked course", () => {
  const method = course("method", "Metode Rekayasa Perangkat Lunak");
  const proposal = {
    ...course("proposal", "Proposal Tugas Akhir"),
    englishTitle: "Final Proposal",
  };
  const others = [algebra, calculus, method, proposal];
  const target = course("target", "Proyek", "Metode RPL (Semester 4), Final Proposal");
  expect(uncovered(target, [], others)).toEqual(["Metode RPL (Semester 4)", "Final Proposal"]);
  expect(uncovered(target, ["method", "proposal"], others)).toEqual([]);
});

test("prerequisites printed without a comma are still separate", () => {
  const target = course(
    "target",
    "Proyek",
    "Kalkulus I (1) Aljabar Vektor (2)*",
    "Kalkulus I* dan Aljabar Vektor*",
  );
  expect(uncovered(target, ["calculus"])).toEqual(["Aljabar Vektor (2)*", "Aljabar Vektor*"]);
  expect(uncovered(target, ["calculus", "algebra"])).toEqual([]);
});

test("credit minimums always stay visible, even beside linked courses", () => {
  const target = course("target", "Tugas Akhir", "Kalkulus I, 96 SKS, tanpa nilai E");
  expect(uncovered(target, ["calculus"])).toEqual(["96 SKS", "tanpa nilai E"]);
});

test("a title two courses share is ambiguous, so linking one does not hide the text", () => {
  const twin = course("calculus-2", "Kalkulus I");
  const target = course("target", "Metode Numerik", "Kalkulus I");
  expect(uncovered(target, ["calculus"], [calculus, twin])).toEqual(["Kalkulus I"]);
});

test("placements that repeat a requirement show it once, and a dash shows nothing", () => {
  expect(uncovered(course("target", "Kerja Praktik", "70 SKS", "70 SKS", "-"), [])).toEqual([
    "70 SKS",
  ]);
  expect(uncovered(course("target", "Kerja Praktik"), [])).toEqual([]);
});
