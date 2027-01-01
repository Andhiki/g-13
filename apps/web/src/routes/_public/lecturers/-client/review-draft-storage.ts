import { Option, Schema } from "effect";
import { CourseId } from "@g13/domain/courses";
import type { ReviewDraft } from "../-shared/review-draft";

const storedDraft = Schema.fromJsonString(
  Schema.Struct({
    course: Schema.NullOr(
      Schema.Struct({
        id: CourseId,
        code: Schema.String,
        nameId: Schema.String,
        nameEn: Schema.String,
      }),
    ),
    anonymous: Schema.Boolean,
    authorName: Schema.String,
    termLabel: Schema.String,
    body: Schema.String,
    ratings: Schema.Struct({
      clarity: Schema.Finite,
      support: Schema.Finite,
      organization: Schema.Finite,
    }),
  }),
);
const parseDraft = Schema.decodeUnknownOption(storedDraft);
const storageKey = (lecturerId: string) => `lecturer-review-draft:${lecturerId}`;
// Keeps drafts for this visit when storage is unavailable or full.
const unsaved = new Map<string, ReviewDraft>();

export function readReviewDraft(lecturerId: string): ReviewDraft | null {
  const kept = unsaved.get(lecturerId);
  if (kept) return kept;
  try {
    return Option.getOrNull(parseDraft(sessionStorage.getItem(storageKey(lecturerId))));
  } catch {
    return null;
  }
}

export function writeReviewDraft(lecturerId: string, draft: ReviewDraft) {
  try {
    sessionStorage.setItem(storageKey(lecturerId), JSON.stringify(draft));
    unsaved.delete(lecturerId);
  } catch {
    unsaved.set(lecturerId, draft);
  }
}

export function clearReviewDraft(lecturerId: string) {
  unsaved.delete(lecturerId);
  try {
    sessionStorage.removeItem(storageKey(lecturerId));
  } catch {
    // Nothing was stored.
  }
}
