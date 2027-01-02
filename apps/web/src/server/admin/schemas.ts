import { Schema } from "effect";

export const adminSearchMaxLength = 512;

const AdminSearch = Schema.Trim.check(Schema.isMaxLength(adminSearchMaxLength));

/** Paging and search fields every dashboard list accepts. */
const AdminPageFields = {
  offset: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  query: Schema.optional(AdminSearch),
};

export const softDeleteStatuses = ["active", "deleted"] as const;

export function localizedText(label: string, max: number) {
  return Schema.Trim.check(
    Schema.isMinLength(1, { message: `Enter the ${label}.` }),
    Schema.isMaxLength(max, { message: `The ${label} must be ${max} characters or fewer.` }),
  );
}

export function adminPageInput<const Statuses extends readonly [string, ...string[]]>(
  statuses: Statuses,
) {
  return Schema.toStandardSchemaV1(
    Schema.Struct({ ...AdminPageFields, status: Schema.Literals(statuses) }),
  );
}

export function softDeleteLifecycleInput<
  const Key extends string,
  Id extends Schema.Top & { readonly DecodingServices: never },
>(key: Key, idSchema: Id) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- computed property keys widen to `string` in TypeScript
  const idField = { [key]: idSchema } as Record<Key, Id>;
  return Schema.toStandardSchemaV1(
    Schema.Struct({ ...idField, action: Schema.Literals(["delete", "restore"]) }),
  );
}

export type AdminSearchSegment = { text: string; match: boolean };

// Mirrors SQLite's lower(): ASCII-only folding keeps highlights in step with
// the server's instr(lower(...)) match and preserves string length.
function foldAscii(value: string) {
  return value.replaceAll(/[A-Z]/g, (char) => char.toLowerCase());
}

export function adminSearchSegments(text: string, searchTerm: string): AdminSearchSegment[] {
  const target = foldAscii(searchTerm.trim());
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
