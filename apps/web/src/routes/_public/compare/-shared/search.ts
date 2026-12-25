import { searchText } from "@/search";
import { changeFields, comparisonFilters } from "./compare-curricula";
import type { ChangeField, ComparisonFilter } from "./compare-curricula";

export type CompareSearch = {
  filter?: ComparisonFilter;
  field?: ChangeField;
  q?: string;
};

const filterSet = new Set<string>(comparisonFilters);
const fieldSet = new Set<string>(changeFields);

export function validateCompareSearch(search: Record<string, unknown>): CompareSearch {
  const rawFilter = searchText(search.filter);
  const rawField = searchText(search.field);
  const query = searchText(search.q);
  const filter =
    rawFilter && rawFilter !== "all" && filterSet.has(rawFilter)
      ? // Narrowed by `filterSet.has`.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        (rawFilter as ComparisonFilter)
      : undefined;
  const field =
    rawField && rawField !== "all" && fieldSet.has(rawField)
      ? // Narrowed by `fieldSet.has`.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        (rawField as ChangeField)
      : undefined;
  return {
    ...(filter ? { filter } : null),
    ...(field ? { field } : null),
    ...(query ? { q: query } : null),
  };
}
