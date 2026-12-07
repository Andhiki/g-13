import { lecturerOrders, type LecturerOrder } from "./lecturer-order";

export const defaultLecturerOrder = "name" satisfies LecturerOrder;
export type LecturerSearch = { sort?: LecturerOrder };

declare module "@tanstack/react-router" {
  interface HistoryState {
    lecturersSearch?: LecturerSearch;
  }
}

export function validateLecturerSearch({ sort }: Record<string, unknown>): LecturerSearch {
  const order = lecturerOrders.find((option) => option === sort);
  return order && order !== defaultLecturerOrder ? { sort: order } : {};
}
