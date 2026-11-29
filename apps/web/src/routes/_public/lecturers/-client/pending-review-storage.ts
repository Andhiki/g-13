import { isPendingReviewId } from "@/server/reviews/schemas";
import type { ReviewId } from "@g13/domain/reviews";

export function readPendingReviewIds(key: string): ReviewId[] {
  const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(stored)) return [];
  return [...new Set(stored.filter(isPendingReviewId))];
}

export function writePendingReviewIds(key: string, ids: ReviewId[]) {
  if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
  else localStorage.removeItem(key);
}
