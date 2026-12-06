type CurriculumSearch = { kurikulum?: string; mk?: string };

/** A non-empty URL search value as text; TanStack parses `?kurikulum=2026` as a number. */
export function searchText(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * The map's URL: an edition and a course. Which exist is only known once the catalog loads,
 * so an unknown edition shows the newest one and an unknown course selects nothing.
 */
export function validateCurriculumSearch(search: Record<string, unknown>): CurriculumSearch {
  return { kurikulum: searchText(search.kurikulum), mk: searchText(search.mk) };
}
