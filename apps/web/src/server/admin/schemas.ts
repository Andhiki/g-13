import { Option, Schema } from "effect";

export const adminSearchMaxLength = 512;

const AdminSearch = Schema.Trim.check(Schema.isMaxLength(adminSearchMaxLength));

/** Paging and search fields every dashboard list accepts. */
export const AdminPageFields = {
  offset: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  query: Schema.optional(AdminSearch),
};

const decodeAdminSearch = Schema.decodeUnknownOption(AdminSearch);
const decodeReviewId = Schema.decodeUnknownOption(Schema.String);

export type AdminListSearch = { q?: string };

/**
 * URL search for dashboard lists; `q` holds the committed (debounced) search.
 * A malformed `q` is dropped rather than failing the route.
 */
export function validateAdminListSearch(search: Record<string, unknown>): AdminListSearch {
  return { q: Option.getOrUndefined(decodeAdminSearch(search.q)) };
}

/** The moderation list's URL search: the list search plus the open review. */
export function validateReviewListSearch(
  search: Record<string, unknown>,
): AdminListSearch & { review?: string } {
  return {
    ...validateAdminListSearch(search),
    review: Option.getOrUndefined(decodeReviewId(search.review)),
  };
}

export type AdminSearchSegment = { text: string; match: boolean };

// Mirrors SQLite's lower(): ASCII-only folding keeps highlights in step with
// the server's instr(lower(...)) match and preserves string length.
function foldAscii(value: string) {
  return value.replaceAll(/[A-Z]/g, (char) => char.toLowerCase());
}

export function adminSearchSegments(text: string, needle: string): AdminSearchSegment[] {
  const target = foldAscii(needle.trim());
  if (!text) return [];
  if (!target) return [{ text, match: false }];
  const haystack = foldAscii(text);
  const segments: AdminSearchSegment[] = [];
  let cursor = 0;
  for (let at = haystack.indexOf(target); at !== -1; at = haystack.indexOf(target, cursor)) {
    if (at > cursor) segments.push({ text: text.slice(cursor, at), match: false });
    cursor = at + target.length;
    segments.push({ text: text.slice(at, cursor), match: true });
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false });
  return segments;
}
