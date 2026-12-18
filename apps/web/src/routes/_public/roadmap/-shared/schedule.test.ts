import { CurriculumCourseId } from "@g13/domain/curricula";
import type { PrerequisiteRelation } from "@g13/domain/curricula";
import { seededCurriculumCatalog, seededEdition } from "@/test/curricula";
import { expect, test } from "bun:test";
import { creditsFor } from "@/courses/course-utils";
import { scheduleCourses, semesterCredits, totalRoadmapCredits } from "./schedule";
import { findConflicts } from "./conflicts";
import { planningInput } from "./planning-input";
import { validateRoadmapSearch } from "./search";
import type { Activity, PlannedCourse, Roadmap } from "./planner";

const input = planningInput(
  validateRoadmapSearch({
    kurikulum: "2021",
    minat: "Lab Sistem Cerdas",
    iup: "tidak",
    magang: "tidak",
  }),
  await seededCurriculumCatalog(),
)!;
const { curriculum } = await seededEdition("2021");
const [template] = curriculum.core;
if (!template) throw new Error("The 2021 edition has core courses.");
const source = CurriculumCourseId.make("source");
const target = CurriculumCourseId.make("target");

for (const timing of ["before", "concurrent"] as const) {
  test(`scheduling and conflicts agree on ${timing} prerequisite timing without mutating input`, () => {
    const courses: PlannedCourse[] = [
      {
        course: { ...template, id: source },
        originalId: "source",
        semester: 2,
        kind: "required",
      },
      {
        course: { ...template, id: target },
        originalId: "target",
        semester: 2,
        kind: "elective",
      },
    ];
    const relations: PrerequisiteRelation[] = [{ source, target, timing }];
    const scheduled = scheduleCourses(courses, relations, input, new Set());
    expect(courses[1].semester).toBe(2);
    expect(scheduled[1].semester).toBe(timing === "concurrent" ? 2 : 4);
    const plan: Roadmap = {
      courses: scheduled,
      relations,
      activities: [],
      totalCredits: 144,
      requiredCredits: 2,
      conflicts: [],
    };
    expect(
      findConflicts(plan, input, new Set()).some((conflict) =>
        conflict.key.includes("prerequisite sequence"),
      ),
    ).toBe(false);
    const overlappingPlan: Roadmap = {
      ...plan,
      courses: scheduled.map((item) =>
        item.course.id === "target" ? { ...item, semester: 2 } : item,
      ),
    };
    expect(
      findConflicts(overlappingPlan, input, new Set()).some((conflict) =>
        conflict.key.includes("prerequisite sequence"),
      ),
    ).toBe(timing === "before");
  });
}

test("semesterCredits and totalRoadmapCredits combine courses and activities", () => {
  const [first, second] = curriculum.core;
  if (!first || !second) throw new Error("The 2021 edition has core courses.");
  const firstCredits = creditsFor(first) ?? 0;
  const secondCredits = creditsFor(second) ?? 0;
  const courses: PlannedCourse[] = [
    {
      course: first,
      originalId: first.id,
      semester: 1,
      kind: "required",
    },
    {
      course: second,
      originalId: second.id,
      semester: 6,
      kind: "elective",
    },
  ];
  const activities: Activity[] = [
    {
      id: "exchange",
      title: "Exchange",
      semester: 6,
      endSemester: 6,
      detail: "",
      fullSemester: true,
      recommendedCredits: 20,
    },
  ];

  expect(semesterCredits(1, courses, activities)).toBe(firstCredits);
  expect(semesterCredits(6, courses, activities)).toBe(secondCredits + 20);
  expect(totalRoadmapCredits(courses, activities)).toBe(firstCredits + secondCredits + 20);
});

test("scheduleCourses terminates when prerequisite relations contain a cycle", () => {
  const courses: PlannedCourse[] = [
    {
      course: { ...template, id: source },
      originalId: "source",
      semester: 3,
      kind: "elective",
    },
    {
      course: { ...template, id: target },
      originalId: "target",
      semester: 3,
      kind: "elective",
    },
  ];
  const relations: PrerequisiteRelation[] = [
    { source, target, timing: "concurrent" },
    { source: target, target: source, timing: "concurrent" },
  ];
  const scheduled = scheduleCourses(courses, relations, input, new Set());
  expect(scheduled).toHaveLength(2);
});
