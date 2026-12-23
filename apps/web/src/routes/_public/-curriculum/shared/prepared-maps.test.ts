import { expect, test } from "bun:test";
import { CurriculumCourseId } from "@g13/domain/curricula";
import { seededEdition } from "@/test/curricula";
import { getPreparedMap } from "./prepared-maps";

for (const id of ["2021", "2026"]) {
  test(`${id} reuses overview and focused maps without modifying cached positions`, async () => {
    const edition = await seededEdition(id);
    const overview = getPreparedMap(edition, null);
    const courseId = edition.curriculum.core[0]?.id ?? null;
    const focused = getPreparedMap(edition, courseId);
    const before = structuredClone(focused.positions);
    for (const course of edition.curriculum.all) getPreparedMap(edition, course.id);
    expect(getPreparedMap(edition, null)).toBe(overview);
    expect(getPreparedMap(edition, courseId)).toBe(focused);
    expect(focused.positions).toEqual(before);
  });
}

test("a required course saved without a semester still shows on the map and opens", async () => {
  const edition = await seededEdition("2026");
  const [template] = edition.curriculum.core;
  const [placement] = template?.placements ?? [];
  if (!template || !placement) throw new Error("The 2026 edition has a placed core course.");
  const course = {
    ...template,
    id: CurriculumCourseId.make("unscheduled"),
    placements: [{ ...placement, semester: null, semesterLabel: "" }],
  };
  const { curriculum } = edition;
  const edited = {
    ...edition,
    curriculum: {
      ...curriculum,
      all: [...curriculum.all, course],
      core: [...curriculum.core, course],
    },
  };
  for (const selectedId of [null, course.id]) {
    const { nodes } = getPreparedMap(edited, selectedId);
    expect(nodes.filter((node) => node.id === course.id)).toHaveLength(1);
  }
  const titles = getPreparedMap(edited, null).nodes.flatMap((node) =>
    node.type === "lane" ? [node.data.title] : [],
  );
  expect(titles).toContain("Semester unspecified");
});
