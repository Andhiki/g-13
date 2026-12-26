import { expect, test } from "bun:test";
import { seededCurriculumCatalog, seededEdition } from "@/test/curricula";
import { registrationList, semesterPlan, takenTogether } from "./next-semester";
import { planningInput } from "./planning-input";
import { validateRoadmapSearch } from "./search";

const catalog = await seededCurriculumCatalog();
const rpld = {
  kurikulum: "2021",
  minat: "Lab Rekayasa Perangkat Lunak dan Data",
  iup: "tidak",
  magang: "tidak",
  semester: 5,
};
function next(search: Record<string, unknown>, semester = 6) {
  const input = planningInput(validateRoadmapSearch(search), catalog);
  if (!input) throw new Error("Incomplete planning fixture");
  return semesterPlan(input, semester);
}

test("a semester's plan adds up its courses, and lists what a move took out of it", () => {
  const before = next(rpld);
  expect(before.later).toEqual([]);
  expect(before.conflicts).toEqual([]);
  const [elective] = before.courses.filter((item) => item.kind === "elective");
  if (!elective) throw new Error("Semester 6 holds no elective.");

  const after = next({ ...rpld, pindah: { [elective.course.id]: 7 } });
  expect(after.credits).toBe(before.credits - 3);
  expect(after.later.map((item) => item.course.id)).toEqual([elective.course.id]);
  expect(after.courses).toHaveLength(before.courses.length - 1);
});

test("a credited internship is listed once, as its course", () => {
  const search = {
    ...rpld,
    kurikulum: "2026",
    minat: "Analisis Data",
    magang: "ya",
    durasi: "panjang",
  };
  const plan = next(search);
  expect(plan.activities).toEqual([]);
  expect(plan.courses.some((item) => item.kind === "internship")).toBe(true);
  // In 2021 it is an activity with its own credits.
  expect(next({ ...rpld, magang: "ya" }).activities.map((item) => item.id)).toEqual(["internship"]);
});

test("community service and its companions move as one", async () => {
  const older = await seededEdition("2021");
  const newer = await seededEdition("2026");
  expect([...takenTogether(older, "UNU22-2002")].sort()).toEqual([
    "UNU22-2001",
    "UNU22-2002",
    "UNU22-2004",
  ]);
  expect(takenTogether(newer, "UNKU260015").size).toBe(4);
  expect([...takenTogether(newer, "PACS262304")]).toEqual(["PACS262304"]);
});

test("the copied list has one line for each course, with its code and credits", () => {
  const { courses } = next(rpld);
  const lines = registrationList(courses, (course) => course.title).split("\n");
  expect(lines).toHaveLength(courses.length);
  expect(lines).toContain("UNU22-2001 KKN PPM (4 SKS)");
});
