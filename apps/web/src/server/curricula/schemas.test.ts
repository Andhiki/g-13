import { expect, test } from "bun:test";
import { CreateCurriculumCourseInput, SavePlacementInput } from "./schemas";

const placement = {
  section: "core",
  label: "Wajib",
  group: "Wajib",
  groupKind: "none",
  semester: 5,
  semesterLabel: "5",
  credits: 3,
  prerequisiteRaw: "-",
  printedPage: null,
  pdfPage: null,
};
const ids = { curriculumId: "2026", curriculumCourseId: "A" };

/** Whether both requests that write a placement accept this semester. */
async function accepted(semester: number | null) {
  const saved = { ...placement, semester };
  const results = await Promise.all([
    SavePlacementInput["~standard"].validate({ ...ids, position: null, placement: saved }),
    CreateCurriculumCourseInput["~standard"].validate({
      curriculumId: "2026",
      id: "A",
      code: "A",
      title: "Mata kuliah A",
      englishTitle: "Course A",
      placement: saved,
    }),
  ]);
  return results.map((result) => !result.issues);
}

test("a placement is saved only in a semester of the degree, or in none", async () => {
  for (const semester of [null, 1, 8]) {
    expect(await accepted(semester), String(semester)).toEqual([true, true]);
  }
  // Below 1 the course would leave the map; past 8 the map would grow empty lanes.
  for (const semester of [-1, 0, 9, 55]) {
    expect(await accepted(semester), String(semester)).toEqual([false, false]);
  }
});
