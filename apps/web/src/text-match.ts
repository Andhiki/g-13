/** Lowercase words of a typed query. Only spaces separate them, so a code like `MII21-1203` stays whole. */
export function queryWords(query: string, locale: string): string[] {
  return query.toLocaleLowerCase(locale).split(/\s+/).filter(Boolean);
}

/** Whether `text` holds every word of `query`, in any order. An empty query matches everything. */
export function includesEveryWord(text: string, query: string, locale: string): boolean {
  const searchable = text.toLocaleLowerCase(locale);
  return queryWords(query, locale).every((word) => searchable.includes(word));
}
