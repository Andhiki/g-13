import { seededCurriculumCatalog } from "@/test/curricula";
import { expect, test } from "bun:test";
import { stripDefaultRoadmapSearch, validateRoadmapSearch } from "./search";
import { answerQuestion, firstUnanswered, questionIndex, quizQuestions } from "./quiz";
import { buildRoadmap } from "./planner.test-support";
import { planningInput } from "./planning-input";

const catalog = await seededCurriculumCatalog();

const baseline = {
  kurikulum: "2026",
  minat: "Analisis Data",
  iup: "tidak",
  magang: "tidak",
  hasil: true,
};
test("quiz links cannot skip missing answers and can revisit earlier answers", () => {
  const incomplete = validateRoadmapSearch({ kurikulum: "2026", langkah: "magang" });
  expect(
    quizQuestions(incomplete, catalog)[
      questionIndex(quizQuestions(incomplete, catalog), incomplete)
    ].key,
  ).toBe("iup");
  const revisiting = validateRoadmapSearch({ ...baseline, langkah: "kurikulum" });
  expect(questionIndex(quizQuestions(revisiting, catalog), revisiting)).toBe(0);
});
test("incompatible choices are skipped by the quiz and never reach the planner", () => {
  const answers = validateRoadmapSearch({
    ...baseline,
    paparan: "exchange",
    durasi: "penuh",
    lulus: "9",
    semesterPaparan: "3",
    ganti: { PACS262605: "PACS262307", MII211234: "missing" },
  });
  expect(answers.paparan).toBeUndefined();
  expect(answers.durasi).toBeUndefined();
  // A required course and an unknown course are not electives, so the planner ignores both.
  expect(planningInput(answers, catalog)?.electiveReplacements).toEqual({});
  expect(answers.lulus).toBe(8);
  expect(answers.semesterPaparan).toBe(6);
  expect(quizQuestions(answers, catalog).map((x) => x.key)).toEqual([
    "kurikulum",
    "iup",
    "minat",
    "magang",
  ]);
  expect(firstUnanswered(answers, catalog)).toBeUndefined();
});

test("a curriculum change clears incompatible recommendations and duration but retains IUP intent", () => {
  const initial = validateRoadmapSearch({
    ...baseline,
    iup: "ya",
    paparan: "exchange",
    magang: "ya",
    durasi: "penuh",
    ganti: { PACS262422: "PACS262307" },
  });
  const next = validateRoadmapSearch(answerQuestion(initial, "kurikulum", "2021"));
  expect(next.minat).toBeUndefined();
  expect(next.durasi).toBeUndefined();
  expect(next.ganti).toBeUndefined();
  expect(next.paparan).toBe("exchange");
  expect(firstUnanswered(next, catalog)?.key).toBe("minat");
});

test("malformed and partial result links resume the first unanswered question", () => {
  expect(
    firstUnanswered(
      validateRoadmapSearch({ hasil: true, kurikulum: "fake", minat: "Analisis Data" }),
      catalog,
    )?.key,
  ).toBe("kurikulum");
  expect(
    firstUnanswered(validateRoadmapSearch({ ...baseline, iup: "ya", paparan: "nonsense" }), catalog)
      ?.key,
  ).toBe("paparan");
  expect(validateRoadmapSearch({ ...baseline, ganti: ["bad"] }).ganti).toBeUndefined();
  expect(validateRoadmapSearch({ ...baseline, ganti: null }).ganti).toBeUndefined();
  // A 2021 laboratory is not a 2026 specialization.
  const otherEdition = validateRoadmapSearch({ ...baseline, minat: "Lab Sistem Cerdas" });
  expect(firstUnanswered(otherEdition, catalog)?.key).toBe("minat");
  expect(planningInput(otherEdition, catalog)).toBeNull();
});

test("conditional answers survive Back, and leaving IUP removes an invalid no-minat exemption", () => {
  const initial = validateRoadmapSearch({
    ...baseline,
    iup: "ya",
    paparan: "double",
    minat: "tanpa-minat",
    magang: "ya",
    durasi: "pendek",
  });
  expect(quizQuestions(initial, catalog).map((x) => x.key)).toEqual([
    "kurikulum",
    "iup",
    "paparan",
    "minat",
    "magang",
    "durasi",
  ]);
  const next = validateRoadmapSearch(answerQuestion(initial, "iup", "tidak"));
  expect(next.paparan).toBeUndefined();
  // Without IUP there is no double degree, so "no specialization" is no longer a choice.
  expect(firstUnanswered(next, catalog)?.key).toBe("minat");
  expect(planningInput(next, catalog)).toBeNull();
  expect(next.durasi).toBe("pendek");
});

test("shared elective replacements update the planned course and restore identically", () => {
  const answers = validateRoadmapSearch({ ...baseline, ganti: { PACS262422: "PACS262501" } });
  const plan = buildRoadmap(answers);
  expect<string | undefined>(
    plan.courses.find((x) => x.originalId === "PACS262422")?.course.id,
  ).toBe("PACS262501");
  // The JSON round trip is what the test checks: answers survive serialization.
  const serialized = JSON.stringify(answers);
  const restored = validateRoadmapSearch(JSON.parse(serialized));
  expect(buildRoadmap(restored)).toEqual(plan);
});

test("a shared link cannot replace required courses, wajib minat, or duplicate planned courses", () => {
  const answers = validateRoadmapSearch({
    ...baseline,
    ganti: { PACS262419: "PACS262501", PACS262605: "PACS262501", PACS262422: "PACS262307" },
  });
  const plan = buildRoadmap(answers);
  expect<string | undefined>(
    plan.courses.find((x) => x.originalId === "PACS262419")?.course.id,
  ).toBe("PACS262419");
  expect<string | undefined>(
    plan.courses.find((x) => x.originalId === "PACS262605")?.course.id,
  ).toBe("PACS262605");
  expect<string | undefined>(
    plan.courses.find((x) => x.originalId === "PACS262422")?.course.id,
  ).toBe("PACS262422");
});

test("numeric curriculum query values accepted by the router restore a direct result link", () => {
  const answers = validateRoadmapSearch({ ...baseline, kurikulum: 2026 });
  expect(answers.kurikulum).toBe("2026");
  expect(firstUnanswered(answers, catalog)).toBeUndefined();
});

test("malformed JSON query objects cannot crash curriculum and semester validation", () => {
  const invalid = { toString: null };
  const answers = validateRoadmapSearch({
    kurikulum: invalid,
    lulus: invalid,
    semesterPaparan: invalid,
  });
  expect(answers.kurikulum).toBeUndefined();
  expect(answers.lulus).toBe(8);
  expect(answers.semesterPaparan).toBe(6);
});

test("2021 internship completes the quiz without duration and recommends 20 credits", () => {
  const answers = validateRoadmapSearch({
    ...baseline,
    kurikulum: "2021",
    minat: "Lab Sistem Cerdas",
    magang: "ya",
  });
  expect(quizQuestions(answers, catalog).some((question) => question.key === "durasi")).toBe(false);
  expect(firstUnanswered(answers, catalog)).toBeUndefined();
  expect(
    buildRoadmap(answers).activities.find((activity) => activity.id === "internship")
      ?.recommendedCredits,
  ).toBe(20);
});

test("incomplete or incompatible answers never reach the planner", () => {
  const baseline = { kurikulum: "2026", minat: "Analisis Data", iup: "tidak", magang: "tidak" };
  for (const answers of [
    {},
    { ...baseline, iup: "ya", paparan: "invalid" },
    { ...baseline, magang: "ya" },
    { ...baseline, minat: "unknown" },
  ]) {
    expect(planningInput(validateRoadmapSearch(answers), catalog)).toBeNull();
  }
});

test("default target and exposure params are stripped only before a curriculum is selected", () => {
  const initial = validateRoadmapSearch({});
  const stripped = stripDefaultRoadmapSearch({ search: initial, next: (s) => s });
  expect(stripped.lulus).toBeUndefined();
  expect(stripped.semesterPaparan).toBeUndefined();

  const explicit = validateRoadmapSearch({ lulus: 7, semesterPaparan: 7 });
  const kept = stripDefaultRoadmapSearch({ search: explicit, next: (s) => s });
  expect(kept.lulus).toBe(7);
  expect(kept.semesterPaparan).toBe(7);

  const selected = validateRoadmapSearch({ ...baseline, lulus: 8, semesterPaparan: 6 });
  const keptWithCurriculum = stripDefaultRoadmapSearch({ search: selected, next: (s) => s });
  expect(keptWithCurriculum.lulus).toBe(8);
  expect(keptWithCurriculum.semesterPaparan).toBe(6);
});
