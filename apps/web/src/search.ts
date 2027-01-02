import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";

type CurriculumSearch = {
  kurikulum?: string;
  mk?: string;
  tampilan?: "daftar";
  kategori?: string;
};

/** A non-empty URL search value as text; TanStack parses `?kurikulum=2026` as a number. */
export function searchText(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** The text of a page's search field in its URL. */
export function searchQuery(value: unknown): string | undefined {
  return searchText(value)?.trim() || undefined;
}

/**
 * Accepts both `?kurikulum=2026` and legacy `?kurikulum=%222026%22` as text so canonical
 * course deep links match without triggering a quoting redirect.
 */
export function parseRouterSearch(searchStr: string): Record<string, unknown> {
  const result: Record<string, unknown> = { ...defaultParseSearch(searchStr) };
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
 * The map's URL: an edition, a course, and `tampilan=daftar` for the list view with its `kategori`
 * filter. Which exist is only known once the catalog loads, so an unknown edition shows the newest
 * one, an unknown course selects nothing, and an unknown category filters nothing.
 */
export function validateCurriculumSearch(search: Record<string, unknown>): CurriculumSearch {
  return {
    kurikulum: searchText(search.kurikulum),
    mk: searchText(search.mk),
    tampilan: search.tampilan === "daftar" ? "daftar" : undefined,
    kategori: searchText(search.kategori),
  };
}
