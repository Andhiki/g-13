import { Effect } from "effect";
import { Database } from "../database";
import type { LecturerReviewsInput } from "./schemas";
import { getLecturerReviewRows } from "./repository";

export function equalWeightAverage(clarity: number, support: number, organization: number): number;
export function equalWeightAverage(
  clarity: number | null,
  support: number | null,
  organization: number | null,
): number | null;
export function equalWeightAverage(
  clarity: number | null,
  support: number | null,
  organization: number | null,
): number | null {
  if (clarity === null || support === null || organization === null) return null;
  return (Number(clarity) + Number(support) + Number(organization)) / 3;
}

export const getLecturerReviewsPage = Effect.fn("getLecturerReviewsPage")(function* (
  input: LecturerReviewsInput,
) {
  const page = yield* Database.query((db) => getLecturerReviewRows(db, input));
  return {
    ...page,
    reviews: page.reviews.map((review) => ({
      ...review,
      overall: equalWeightAverage(review.clarity, review.support, review.organization),
    })),
  };
});
