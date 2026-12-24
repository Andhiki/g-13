import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";

type CurriculumSearch = { kurikulum?: string; mk?: string };

/** A non-empty URL search value as text; TanStack parses `?kurikulum=2026` as a number. */
export function searchText(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * Accepts both `?kurikulum=2026` and legacy `?kurikulum=%222026%22` as text so canonical
 * course deep links match without triggering a quoting redirect.
 */
export function parseRouterSearch(searchStr: string): Record<string, unknown> {
  const parsed: unknown = defaultParseSearch(searchStr);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
  const result: Record<string, unknown> = Object.fromEntries(Object.entries(parsed));
  if (typeof result.kurikulum === "number" && Number.isFinite(result.kurikulum)) {
    result.kurikulum = String(result.kurikulum);
  }
  return result;
}

/** Emits numeric `kurikulum` editions unquoted (`?kurikulum=2026`) to match canonical URLs. */
export function stringifyRouterSearch(search: Record<string, unknown>): string {
  return defaultStringifySearch(search).replaceAll(/([?&]kurikulum=)%22(\d+)%22(?=&|$)/g, "$1$2");
}

/**
 * The map's URL: an edition and a course. Which exist is only known once the catalog loads,
 * so an unknown edition shows the newest one and an unknown course selects nothing.
 */
export function validateCurriculumSearch(search: Record<string, unknown>): CurriculumSearch {
  return { kurikulum: searchText(search.kurikulum), mk: searchText(search.mk) };
}
