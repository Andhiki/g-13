import type { ReviewOrder } from "@/server/reviews/schemas";
import { lecturerOrders } from "./lecturer-order";
import type { LecturerOrder } from "./lecturer-order";

export const defaultLecturerOrder = "reviews" satisfies LecturerOrder;
export type LecturerSearch = { sort?: LecturerOrder; q?: string };

declare module "@tanstack/react-router" {
  interface HistoryState {
    lecturersSearch?: LecturerSearch;
  }
}

const sortedReviewOrders = ["oldest", "highest", "lowest"] as const satisfies ReviewOrder[];

/** The lecturer page's course filter, which links from a course set, and a review order other than newest first. */
export type LecturerDetailSearch = {
  course?: string;
  sort?: (typeof sortedReviewOrders)[number];
};

export function validateLecturerDetailSearch({
  course,
  sort,
}: Record<string, unknown>): LecturerDetailSearch {
  const order = sortedReviewOrders.find((option) => option === sort);
  return {
    ...(typeof course === "string" && course && { course }),
    ...(order && { sort: order }),
  };
}

export function validateLecturerSearch({ sort, q }: Record<string, unknown>): LecturerSearch {
  const order = lecturerOrders.find((option) => option === sort);
  const query = typeof q === "string" ? q.trim() : "";
  return {
    ...(order && order !== defaultLecturerOrder && { sort: order }),
    ...(query && { q: query }),
  };
}
