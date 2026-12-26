import { expect, test } from "bun:test";
import { seededCurriculumCatalog } from "@/test/curricula";
import { interests } from "./options";
import { conflictMessages, planFor } from "./planner.test-support";
import type { Roadmap } from "./planner";
import { validateRoadmapSearch } from "./search";

const regular2021 = {
  kurikulum: "2021",
  minat: "Lab Rekayasa Perangkat Lunak dan Data",
  iup: "tidak",
  magang: "tidak",
  semester: 4,
};
const regular2026 = { ...regular2021, kurikulum: "2026", minat: "Analisis Data" };
const semesters = (plan: Roadmap) =>
  Object.fromEntries(plan.courses.map((item) => [item.course.id, item.semester]));

/** The courses two plans put in different semesters, as `id: before>after`. */
const changes = (before: Roadmap, after: Roadmap) => {
  const next = semesters(after);
  return Object.entries(semesters(before)).flatMap(([id, term]) =>
    next[id] === term ? [] : [`${id}: ${term}>${next[id]}`],
  );
};

test("a move to where a course already sits changes nothing", async () => {
  for (const edition of await seededCurriculumCatalog()) {
    for (const { value: minat } of interests(edition)) {
      for (const magang of ["ya", "tidak"]) {
        for (let semester = 2; semester <= 8; semester++) {
          const search = {
            kurikulum: edition.curriculum.id,
            minat,
            iup: "tidak",
            magang,
            durasi: "panjang",
            semester,
          };
          const plan = planFor(search);
          expect(changes(plan, planFor({ ...search, pindah: semesters(plan) }))).toEqual([]);
        }
      }
    }
  }
});

test("a required course moves a year and takes the courses that need it along", () => {
  // Kecerdasan Artifisial, semester 3 in 2026.
  const before = planFor({ ...regular2026, semester: 2 });
  const after = planFor({ ...regular2026, semester: 2, pindah: { PACS262304: 4 } });
  const moved = changes(before, after);
  expect(moved).toContain("PACS262304: 3>5");
  expect(moved).toContain("PACS262413: 4>6");
  const needs = new Set(["PACS262304"]);
  for (let size = 0; size !== needs.size;) {
    size = needs.size;
    for (const { source, target } of after.relations) if (needs.has(source)) needs.add(target);
  }
  // Only electives make room for them, since those fill whatever credits are left.
  const kinds = new Map<string, string>(after.courses.map((item) => [item.course.id, item.kind]));
  const others = moved.filter((change) => {
    const [id = ""] = change.split(":");
    return !needs.has(id) && kinds.get(id) !== "elective";
  });
  expect(others).toEqual([]);
});

test("moving an elective leaves its place empty instead of pulling another course forward", () => {
  const before = planFor(regular2026);
  const elective = before.courses.find((item) => item.kind === "elective" && item.semester === 5);
  if (!elective) throw new Error("The plan holds no elective in semester 5.");
  const after = planFor({ ...regular2026, pindah: { [elective.course.id]: 6 } });
  expect(changes(before, after)).toEqual([
    `${elective.course.id}: 5>${semesters(after)[elective.course.id]}`,
  ]);
  expect(after.totalCredits).toBe(before.totalCredits);
});

test("a course moved past its last semester lands in semester 8 with a warning", () => {
  const failed = { ...regular2021, semester: 6, selesai: { "MMM-1101": false } };
  expect(semesters(planFor(failed))["MMM-1101"]).toBe(7);
  const late = planFor({ ...failed, pindah: { "MMM-1101": 8 } });
  expect(semesters(late)["MMM-1101"]).toBe(8);
  expect(conflictMessages(late)).toContain(
    "Kalkulus 1 biasanya diambil di semester 1. Cek apakah dibuka di semester 8.",
  );
});

test("the link keeps valid moves and limits, and only with a current semester", () => {
  const link = { ...regular2026, pindah: { PACS262304: 6, a: 9, b: "6", c: 1 }, batas: "20" };
  expect(validateRoadmapSearch(link)).toMatchObject({ pindah: { PACS262304: 6 }, batas: 20 });
  expect(validateRoadmapSearch({ ...link, batas: 24 }).batas).toBeUndefined();
  const started = validateRoadmapSearch({ ...link, semester: undefined });
  expect(started.pindah).toBeUndefined();
  expect(started.batas).toBeUndefined();
});
