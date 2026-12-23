import { expect, test } from "bun:test";
import { seededCurriculumCatalog, seededEdition } from "@/test/curricula";
import { assignedCoreSemester } from "@/courses/course-utils";
import { courseLayout } from "@/courses/layout";
import { LANE_STEP } from "@/graph/model";
import { buildMap, createMapLayout } from "./map-layout";

const catalog = await seededCurriculumCatalog();
const { cardWidth, cardHeight } = courseLayout;

for (const { curriculum, relations } of catalog) {
  const layout = createMapLayout(curriculum, relations);
  const cardsOn = (selectedId: string | null) =>
    buildMap(layout, selectedId, () => {}).nodes.filter((node) => node.type === "course");

  test(`the ${curriculum.id} map shows every course once, on cards that do not overlap`, () => {
    const cards = cardsOn(null);
    expect(cards.map((card) => card.id).sort()).toEqual(curriculum.all.map(({ id }) => id).sort());

    const overlapping = cards.flatMap((a, index) =>
      cards
        .slice(index + 1)
        .filter(
          (b) =>
            Math.abs(a.position.x - b.position.x) < cardWidth &&
            Math.abs(a.position.y - b.position.y) < cardHeight,
        )
        .map((b) => [a.id, b.id]),
    );
    expect(overlapping).toEqual([]);
  });

  test(`each required ${curriculum.id} course sits under its own semester`, () => {
    const { nodes } = buildMap(layout, null, () => {});
    const xOf = (id: string) => {
      const node = nodes.find((item) => item.id === id);
      if (!node) throw new Error(`${id} is not on the map`);
      return node.position.x;
    };
    for (const course of curriculum.core) {
      const offset = xOf(course.id) - xOf(`lane-semester-${assignedCoreSemester(course)}`);
      expect(offset >= 0 && offset < LANE_STEP, `${course.id} is outside its semester`).toBe(true);
    }
  });

  test(`opening a ${curriculum.id} course shows only its direct prerequisites and dependents`, () => {
    const semesters = new Map(
      curriculum.all.map((course) => [course.id, assignedCoreSemester(course)]),
    );
    // The map leaves out prerequisites taken in the same semester as the course.
    const drawn = relations.filter(({ source, target }) => {
      const semester = semesters.get(source);
      return semester === null || semester !== semesters.get(target);
    });
    for (const course of curriculum.all) {
      const prerequisites = drawn.filter((r) => r.target === course.id).map((r) => r.source);
      const dependents = drawn.filter((r) => r.source === course.id).map((r) => r.target);
      const cards = cardsOn(course.id);
      const center = cards.find((card) => card.id === course.id);
      if (!center) throw new Error(`${course.id} is missing from its own map`);

      const on = (side: (x: number) => boolean) =>
        cards.filter((card) => side(card.position.x - center.position.x)).map((card) => card.id);
      expect(on((x) => x < 0).sort(), `before ${course.id}`).toEqual([...prerequisites].sort());
      expect(on((x) => x > 0).sort(), `after ${course.id}`).toEqual([...dependents].sort());
      expect(on((x) => x === 0)).toEqual([course.id]);
    }
  });
}

test("an open course marks what it needs and what needs it, not the whole chain", async () => {
  const { curriculum, relations } = await seededEdition("2026");
  // Pemrograman → Algoritma dan Struktur Data → Desain dan Analisis Algoritma → Pemrograman Kompetitif.
  const { nodes } = buildMap(createMapLayout(curriculum, relations), "PACS262302", () => {});
  const states = nodes.flatMap((node) =>
    node.type === "course" ? [[node.id, node.data.state]] : [],
  );
  expect(Object.fromEntries(states)).toEqual({
    PACS262201: "prerequisite",
    PACS262302: "selected",
    PACS262414: "dependent",
  });
});
