import type { ReviewId } from "@g13/domain/reviews";

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isPendingReviewId(value: unknown): value is ReviewId {
  return typeof value === "string" && uuidV4.test(value);
}

const listeners = new Set<() => void>();
// Keys whose storage could not be cleared; they read as empty for the rest of the visit.
const forgotten = new Set<string>();

function parsePendingReviewIds(raw: string | null): ReviewId[] {
  const stored: unknown = JSON.parse(raw ?? "[]");
  const ids: unknown[] = Array.isArray(stored) ? stored : [];
  return [...new Set(ids.filter(isPendingReviewId))];
}

export function readPendingReviewIds(key: string): ReviewId[] {
  return parsePendingReviewIds(localStorage.getItem(key));
}

export function writePendingReviewIds(key: string, ids: ReviewId[]) {
  if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
  else localStorage.removeItem(key);
  forgotten.delete(key);
  for (const listener of listeners) listener();
}

export function forgetPendingReviewIds(key: string) {
  forgotten.add(key);
  for (const listener of listeners) listener();
}

export function subscribePendingReviewIds(listener: () => void) {
  const onStorage = () => listener();
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The raw stored list, so snapshots compare by value; parse it with `pendingReviewIdsFrom`. */
export function readStoredPendingReviewIds(key: string): string | null {
  if (forgotten.has(key)) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function pendingReviewIdsFrom(raw: string | null): ReviewId[] {
  try {
    return parsePendingReviewIds(raw);
  } catch {
    return [];
  }
}
