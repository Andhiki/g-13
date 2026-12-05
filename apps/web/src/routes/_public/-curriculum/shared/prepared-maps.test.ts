import { expect, test } from "bun:test";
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
