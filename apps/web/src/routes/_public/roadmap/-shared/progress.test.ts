import { expect, test } from "bun:test";
import { seededCurriculumCatalog, seededEdition } from "@/test/curricula";
import { planningInput } from "./planning-input";
import { offeredReplacements } from "./replacements";
import { answerQuestion } from "./quiz";
import { interests } from "./options";
import { buildRoadmap, conflictMessages, planFor } from "./planner.test-support";
import { passedCredits } from "./progress";
import { validateRoadmapSearch } from "./search";
import type { Roadmap } from "./planner";

const regular2026 = { kurikulum: "2026", minat: "Analisis Data", iup: "tidak", magang: "tidak" };
const regular2021 = { ...regular2026, kurikulum: "2021", minat: "Lab Sistem Cerdas" };
const semesterOf = (plan: Roadmap, id: string) =>
  plan.courses.find((item) => item.course.id === id)?.semester;
const placements = (plan: Roadmap) =>
  plan.courses.map((item) => `${item.course.id}@${item.semester}`).sort();

test("a student who passed everything so far keeps the rest of the plan from semester 1", async () => {
  for (const edition of await seededCurriculumCatalog()) {
    for (const { value: minat } of interests(edition)) {
      for (const paparan of [undefined, "exchange", "internship", "double"]) {
        for (let semester = 2; semester <= 8; semester++) {
          const search = {
            kurikulum: edition.curriculum.id,
            minat,
            iup: paparan ? "ya" : "tidak",
            paparan,
            magang: "ya",
            durasi: "panjang",
          };
          const fromStart = planFor(search);
          const electives = fromStart.courses.filter(
            (item) => item.kind === "elective" && item.semester < semester,
          );
          const plan = planFor({
            ...search,
            semester,
            selesai: Object.fromEntries(electives.map((item) => [item.course.id, true])),
          });
          expect(placements(plan)).toEqual(placements(fromStart));
          expect(
            plan.courses.every((item) => Boolean(item.passed) === item.semester < semester),
          ).toBe(true);
        }
      }
    }
  }
});

test("a failed first-semester course waits a year and pushes back what needs it", () => {
  const plan = planFor({ ...regular2021, semester: 2, selesai: { "MII21-1201": false } });
  // Pemrograman runs again in semester 3, so Algoritma dan Struktur Data moves from 2 to 4.
  expect(semesterOf(plan, "MII21-1201")).toBe(3);
  expect(semesterOf(plan, "MII21-1203")).toBe(4);
  expect(semesterOf(plan, "MII21-1006")).toBe(2);
});

test("a course taken but not passed is repeated without holding back what the books still allow", () => {
  // 2021, printed p. 258: a prerequisite only has to have been followed through the final exam.
  const asd = "MII21-1203";
  const notTaken = planFor({ ...regular2021, semester: 3, selesai: { [asd]: false } });
  const failed = planFor({ ...regular2021, semester: 3, selesai: { [asd]: "taken" } });
  const onTrack = planFor({ ...regular2021, semester: 3 });
  expect(semesterOf(failed, asd)).toBe(4);
  // Analisis Algoritma, Workshop Implementasi and Pengolahan Citra Digital all need it.
  for (const id of ["MII21-2201", "MII21-2504", "MII21-2204"]) {
    expect(semesterOf(failed, id)).toBe(semesterOf(onTrack, id));
    expect(semesterOf(notTaken, id)).toBeGreaterThan(semesterOf(onTrack, id) ?? 8);
  }
  expect(conflictMessages(failed)).toEqual(conflictMessages(onTrack));
  // The repeat earns its credits only once it is passed.
  expect(passedCredits(failed, 3)).toBe(passedCredits(notTaken, 3));
});

test("in 2026 only the starred prerequisites stand on a course taken but not passed", () => {
  // Printed p. 170: "*) Mata kuliah prasyarat sudah pernah diambil sebelumnya (tidak harus lulus)."
  const ai = "PACS262304";
  const search = { ...regular2026, minat: "Kecerdasan Artifisial", semester: 4 };
  const notTaken = planFor({ ...search, selesai: { [ai]: false } });
  const failed = planFor({ ...search, selesai: { [ai]: "taken" } });
  expect(semesterOf(failed, ai)).toBe(5);
  // Pembelajaran Mesin and Workshop Proyek Kecerdasan Artifisial are starred.
  for (const id of ["PACS262413", "PACS262424"]) {
    expect(semesterOf(notTaken, id)).toBe(6);
    expect(semesterOf(failed, id)).toBe(4);
  }
  // Every other course that needs it still comes after the repeat.
  const waiting = failed.relations.filter((relation) => relation.source === ai);
  expect(waiting.length).toBeGreaterThan(0);
  for (const { target } of waiting) {
    expect(semesterOf(failed, target) ?? 9).toBeGreaterThan(5);
  }
});

test("courses left behind never land before the current semester or over 24 credits early on", () => {
  const plan = planFor({
    ...regular2026,
    semester: 4,
    selesai: { PAKF262103: false, PACS262203: false, PACS262301: false },
  });
  expect(plan.courses.every((item) => item.passed || item.semester >= 4)).toBe(true);
  expect(semesterOf(plan, "PAKF262103")).toBe(5);
  expect(semesterOf(plan, "PACS262203")).toBe(6);
  expect(conflictMessages(plan).some((text) => text.includes("melebihi batas"))).toBe(false);
  expect(plan.totalCredits).toBeGreaterThanOrEqual(144);
});

test("passed electives count toward the credits, including ones the planner never recommends", () => {
  const before = planFor({ ...regular2021, semester: 6 });
  // An MBKM internship module: 4 credits, no official semester.
  const plan = planFor({ ...regular2021, semester: 6, selesai: { "MII21-3014": true } });
  expect(plan.courses.find((item) => item.course.id === "MII21-3014")).toMatchObject({
    kind: "elective",
    passed: true,
  });
  expect(passedCredits(plan, 6)).toBe(passedCredits(before, 6) + 4);
  const open = (roadmap: Roadmap) =>
    roadmap.courses.filter((item) => item.kind === "elective" && !item.passed).length;
  expect(open(plan)).toBeLessThan(open(before));
});

test("an elective is only assumed passed when the student ticks it", () => {
  const plan = planFor({ ...regular2026, semester: 5 });
  expect(plan.courses.some((item) => item.kind === "elective" && item.passed)).toBe(false);
  expect(plan.courses.filter((item) => item.kind === "interest" && item.passed)).toHaveLength(1);
});

test("a required course with no usual semester left is planned last with a warning", () => {
  const plan = planFor({ ...regular2021, semester: 8, selesai: { "MMM-1101": false } });
  expect(semesterOf(plan, "MMM-1101")).toBe(8);
  expect(conflictMessages(plan)).toContain(
    "Kalkulus 1 biasanya diambil di semester 1. Cek apakah dibuka di semester 8.",
  );
});

test("a course listed in an odd and an even semester gets no warning in either", () => {
  // Metodologi Penelitian Ilmu Komputer is listed in semesters 4 and 5, and planned in 5.
  const plan = planFor({ ...regular2026, semester: 5 });
  expect(semesterOf(plan, "PACS262412")).toBe(5);
  expect(conflictMessages(plan)).toEqual([]);
});

test("an unfinished internship moves to the current semester, and a finished one stays behind", () => {
  const search = { ...regular2026, magang: "ya", durasi: "pendek", semester: 7 };
  const done = planFor(search);
  expect(done.courses.find((item) => item.kind === "internship")).toMatchObject({
    semester: 6,
    passed: true,
  });
  const open = planFor({ ...search, selesai: { PACS262608: false, PACS262605: false } });
  expect(semesterOf(open, "PACS262608")).toBe(7);
  expect(semesterOf(open, "PACS262605")).toBe(7);
  expect(open.activities.find((item) => item.id === "internship")?.semester).toBe(7);

  const activity = { ...regular2021, magang: "ya", semester: 7 };
  expect(planFor(activity).activities[0]?.semester).toBe(6);
  expect(planFor({ ...activity, selesai: { internship: false } }).activities[0]?.semester).toBe(7);
});

test("the swap dialog leaves out a course whose prerequisite would come after it", async () => {
  // The internship reserves semester 6, so the course left behind waits until semester 8.
  const search = validateRoadmapSearch({
    ...regular2021,
    minat: "Lab Rekayasa Perangkat Lunak dan Data",
    magang: "ya",
    semester: 5,
    selesai: { "MII21-2503": false },
  });
  const input = planningInput(search, await seededCurriculumCatalog());
  if (!input) throw new Error("Incomplete planning fixture");
  const plan = buildRoadmap(search);
  expect(semesterOf(plan, "MII21-2503")).toBe(8);
  const elective = plan.courses.find((item) => item.kind === "elective" && !item.passed);
  if (!elective) throw new Error("The plan holds no elective.");
  const offered = offeredReplacements(input, plan, elective).map((course) => course.id);
  // Needs MII21-2503 first and is an odd-semester elective.
  expect<string[]>(offered).not.toContain("MII21-3504");
  expect(offered.length).toBeGreaterThan(10);
});

test("a swap never replaces an elective the student already passed", () => {
  const plan = planFor({
    ...regular2026,
    semester: 5,
    selesai: { PACS262422: true },
    ganti: { PACS262422: "PACS262402" },
  });
  expect(plan.courses.find((item) => item.course.id === "PACS262422")?.passed).toBe(true);
  expect(semesterOf(plan, "PACS262402")).toBeUndefined();
});

test("the link carries the semester, and older links still open the plan from semester 1", async () => {
  const older = validateRoadmapSearch(regular2026);
  expect(older.semester).toBeUndefined();
  expect(older.selesai).toBeUndefined();
  expect(buildRoadmap(older).courses.some((item) => item.passed)).toBe(false);

  const search = validateRoadmapSearch({
    ...regular2026,
    semester: "5",
    selesai: { PAKF262103: false, PACS262422: true, PACS262304: "taken", PACS262101: "ya" },
  });
  expect(search.semester).toBe(5);
  expect(search.selesai).toEqual({ PAKF262103: false, PACS262422: true, PACS262304: "taken" });
  const serialized = JSON.stringify(search);
  expect(buildRoadmap(validateRoadmapSearch(JSON.parse(serialized)))).toEqual(buildRoadmap(search));

  for (const semester of [1, 9, 2.5, "x", null, { toString: null }]) {
    const invalid = validateRoadmapSearch({ ...regular2026, semester, selesai: { a: true } });
    expect(invalid.semester).toBeUndefined();
    expect(invalid.selesai).toBeUndefined();
  }
  // Semester 8 leaves no time for a 7-semester target.
  expect(validateRoadmapSearch({ ...regular2026, semester: 8, lulus: 7 }).lulus).toBe(8);

  const unknown = planFor({ ...regular2026, semester: 5, selesai: { missing: true } });
  const known = new Set((await seededEdition("2026")).curriculum.all.map((course) => course.id));
  expect(unknown.courses.every((item) => known.has(item.course.id))).toBe(true);
});

test("changing the curriculum keeps the semester and drops the old edition's courses", () => {
  const search = validateRoadmapSearch({
    ...regular2026,
    semester: 5,
    selesai: { PAKF262103: false },
  });
  const next = validateRoadmapSearch(answerQuestion(search, "kurikulum", "2021"));
  expect(next.semester).toBe(5);
  expect(next.selesai).toBeUndefined();
});
