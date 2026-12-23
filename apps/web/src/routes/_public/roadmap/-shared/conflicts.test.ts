import { expect, test } from "bun:test";
import { buildRoadmap, conflictMessages } from "./planner.test-support";
import { validateRoadmapSearch } from "./search";

const student2026 = { kurikulum: "2026", minat: "Analisis Data", iup: "tidak", magang: "tidak" };
const student2021 = { ...student2026, kurikulum: "2021", minat: "Lab Sistem Cerdas" };

/** The keys of the notices in the student's plan, without their values. */
const notices = (answers: Record<string, unknown>) =>
  buildRoadmap(validateRoadmapSearch(answers)).conflicts.map((conflict) => conflict.key);

const communityService =
  "Semester {{v0}}: schedule community service between semesters or confirm concurrent course limits with the program.";
const exchangeAndInternship =
  "Student exchange and internship are both planned in semester 6. Move the exposure or confirm the activity schedule.";
const doubleDegree =
  "A double degree graduation target cannot be assessed without partner university duration and equivalencies.";
const undecided = "IUP international exposure has not been determined.";

test("2021 plans warn once when community service shares a semester with other courses", () => {
  const plan = buildRoadmap(validateRoadmapSearch(student2021));
  const service = plan.courses.find((item) => item.course.id === "UNU22-2001");
  if (!service) throw new Error("The 2021 plan includes community service.");
  expect(plan.conflicts.filter((conflict) => conflict.key === communityService)).toEqual([
    { key: communityService, values: { v0: service.semester } },
  ]);
  // The 2026 edition moves its community service group itself, so it has no such rule.
  expect(notices(student2026)).not.toContain(communityService);
});

test("an exchange in semester 6 warns about an internship planned in the same semester", () => {
  for (const student of [student2021, { ...student2026, durasi: "pendek" }]) {
    const both = { ...student, iup: "ya", paparan: "exchange", magang: "ya", semesterPaparan: 6 };
    expect(notices(both)).toContain(exchangeAndInternship);
    expect(notices({ ...both, semesterPaparan: 7 })).not.toContain(exchangeAndInternship);
    expect(notices({ ...both, magang: "tidak" })).not.toContain(exchangeAndInternship);
    // One international internship is one activity, not a clash.
    expect(notices({ ...both, paparan: "internship" })).not.toContain(exchangeAndInternship);
  }
});

test("exposure notices follow the chosen exposure", () => {
  const iup = { ...student2026, iup: "ya" };
  expect(notices({ ...iup, paparan: "undecided" })).toContain(undecided);
  expect(notices({ ...iup, paparan: "double" })).toContain(doubleDegree);
  for (const paparan of ["exchange", "course", "competition", "conference"]) {
    expect(notices({ ...iup, paparan })).not.toContain(undecided);
    expect(notices({ ...iup, paparan })).not.toContain(doubleDegree);
  }
  expect(notices(student2026)).not.toContain(undecided);
});

test("every notice reads as a finished sentence with course names filled in", () => {
  for (const answers of [
    student2021,
    { ...student2021, iup: "ya", paparan: "double", magang: "ya" },
    { ...student2026, iup: "ya", paparan: "exchange", semesterPaparan: 6, lulus: 7 },
  ]) {
    const messages = conflictMessages(buildRoadmap(validateRoadmapSearch(answers)));
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) expect(message).not.toMatch(/\{\{|\[object|undefined/);
  }
});
