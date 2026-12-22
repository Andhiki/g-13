import { lecturerOrders } from "./lecturer-order";
import type { LecturerOrder } from "./lecturer-order";

export const defaultLecturerOrder = "name" satisfies LecturerOrder;
export type LecturerSearch = { sort?: LecturerOrder; q?: string };

declare module "@tanstack/react-router" {
  interface HistoryState {
    lecturersSearch?: LecturerSearch;
  }
}

export function validateLecturerSearch({ sort, q }: Record<string, unknown>): LecturerSearch {
  const order = lecturerOrders.find((option) => option === sort);
  const query = typeof q === "string" ? q.trim() : "";
  return {
    ...(order && order !== defaultLecturerOrder && { sort: order }),
    ...(query && { q: query }),
  };
}
