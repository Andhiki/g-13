import type { CurriculumEdition } from "@g13/domain/curricula";
import { buildMap, createMapLayout } from "./map-layout";

// Keyed by edition object, so a refetched catalog lays out afresh and old layouts are collected.
const layouts = new WeakMap<CurriculumEdition, ReturnType<typeof createMapLayout>>();
const views = new WeakMap<CurriculumEdition, Map<string | null, ReturnType<typeof buildMap>>>();
const choose = () => {};

export function getPreparedMap(edition: CurriculumEdition, selectedId: string | null) {
  let layout = layouts.get(edition);
  if (!layout) {
    layout = createMapLayout(edition.curriculum, edition.relations);
    layouts.set(edition, layout);
  }
  let prepared = views.get(edition);
  if (!prepared) {
    prepared = new Map();
    views.set(edition, prepared);
  }
  let map = prepared.get(selectedId);
  if (!map) {
    map = buildMap(layout, layout.data.all, selectedId, choose);
    prepared.set(selectedId, map);
  }
  return map;
}
