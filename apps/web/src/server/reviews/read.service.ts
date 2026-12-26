import { Effect } from "effect";
import type { LecturerReviewsInput } from "./schemas";
import { getLecturerReviewRows } from "./repository";

/** The three rating averages weighted equally, or null without reviews. */
export function overallAverage(row: {
  clarityAverage: number | null;
  supportAverage: number | null;
  organizationAverage: number | null;
}): number | null {
  const { clarityAverage, supportAverage, organizationAverage } = row;
  if (clarityAverage === null || supportAverage === null || organizationAverage === null) {
    return null;
  }
  return (Number(clarityAverage) + Number(supportAverage) + Number(organizationAverage)) / 3;
}

export const getLecturerReviewsPage = Effect.fn("getLecturerReviewsPage")(function* (
  input: LecturerReviewsInput,
) {
  const page = yield* getLecturerReviewRows(input);
  return {
    ...page,
    reviews: page.reviews.map((review) => ({
      ...review,
      overall: (review.clarity + review.support + review.organization) / 3,
    })),
  };
});
