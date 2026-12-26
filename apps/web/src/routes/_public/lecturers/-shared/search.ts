import { lecturerOrders } from "./lecturer-order";
import type { LecturerOrder } from "./lecturer-order";

export const defaultLecturerOrder = "reviews" satisfies LecturerOrder;
export type LecturerSearch = { sort?: LecturerOrder; q?: string };

declare module "@tanstack/react-router" {
  interface HistoryState {
    lecturersSearch?: LecturerSearch;
  }
}

/** The lecturer page's course filter, which links from a course set. */
export type LecturerDetailSearch = { course?: string };

export function validateLecturerDetailSearch({
  course,
}: Record<string, unknown>): LecturerDetailSearch {
  return typeof course === "string" && course ? { course } : {};
}

export function validateLecturerSearch({ sort, q }: Record<string, unknown>): LecturerSearch {
  const order = lecturerOrders.find((option) => option === sort);
  const query = typeof q === "string" ? q.trim() : "";
  return {
    ...(order && order !== defaultLecturerOrder && { sort: order }),
    ...(query && { q: query }),
  };
}
