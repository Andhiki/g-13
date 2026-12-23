import { expect, test } from "bun:test";
import { seededCurriculumCatalog } from "@/test/curricula";
import { buildRoadmap } from "./planner";
import { planningInput } from "./planning-input";
import { getRoadmap } from "./roadmap-cache";
import { validateRoadmapSearch } from "./search";

const catalog = await seededCurriculumCatalog();
const base = { kurikulum: "2026", minat: "Analisis Data", iup: "tidak", magang: "tidak" };
const input = (answers: Record<string, unknown> = {}, editions = catalog) => {
  const planning = planningInput(validateRoadmapSearch({ ...base, ...answers }), editions);
  if (!planning) throw new Error("Incomplete planning fixture");
  return planning;
};

test("the same answers reuse a plan and any changed answer gets its own", () => {
  const plan = getRoadmap(input());
  expect(getRoadmap(input())).toBe(plan);
  for (const change of [
    { lulus: 7 },
    { minat: "Komputasi Cerdas" },
    { magang: "ya", durasi: "penuh" },
    { iup: "ya", paparan: "exchange", semesterPaparan: 7 },
    { ganti: { PACS262422: "PACS262501" } },
    { kurikulum: "2021", minat: "Lab Sistem Cerdas" },
  ]) {
    const changed = getRoadmap(input(change));
    expect(changed).not.toEqual(plan);
    expect(changed).toEqual(buildRoadmap(input(change)));
  }
});

test("a refetched curriculum is planned afresh", () => {
  const plan = getRoadmap(input());
  const refetched = catalog.map((edition) => ({
    ...edition,
    relations: edition.relations.filter((relation) => relation.target !== "PAKF262106"),
  }));
  const replanned = getRoadmap(input({}, refetched));
  expect(replanned.conflicts).toHaveLength(plan.conflicts.length - 1);
});
