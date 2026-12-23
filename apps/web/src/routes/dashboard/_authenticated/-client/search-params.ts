import { searchText } from "@/search";

export const adminSearchMaxLength = 512;

export type AdminListSearch = { q?: string };

/**
 * Pure URL search validators for dashboard routes. Kept free of `effect/Schema`
 * so TanStack Start's root entry bundle (which includes every route's `validateSearch`)
 * does not ship `effect/Schema` to public pages.
 */
export function validateAdminListSearch(search: Record<string, unknown>): AdminListSearch {
  if (typeof search.q !== "string") return { q: undefined };
  const trimmed = search.q.trim();
  return { q: trimmed.length <= adminSearchMaxLength ? trimmed : undefined };
}

export function validateReviewListSearch(
  search: Record<string, unknown>,
): AdminListSearch & { review?: string } {
  return {
    ...validateAdminListSearch(search),
    review: typeof search.review === "string" ? search.review : undefined,
  };
}

export function validateCurriculumPageSearch(search: Record<string, unknown>): {
  edition?: string;
  course?: string;
} {
  return { edition: searchText(search.edition), course: searchText(search.course) };
}
