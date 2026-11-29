import type { createDatabase } from "@g13/db/client";
import type { LecturerReviewsInput } from "./schemas";
import { getLecturerReviewRows } from "./repository";

type Database = ReturnType<typeof createDatabase>;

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

export async function getLecturerReviewsPage(db: Database, input: LecturerReviewsInput) {
  const page = await getLecturerReviewRows(db, input);
  return {
    ...page,
    reviews: page.reviews.map((review) => ({
      ...review,
      overall: equalWeightAverage(review.clarity, review.support, review.organization),
    })),
  };
}
