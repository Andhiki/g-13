import { loadDashboardHome } from "@/server/dashboard/handler";
import {
  adminQueryOptions,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const dashboardHomeQuery = () =>
  adminQueryOptions(["admin", "home"] as const, () => loadDashboardHome(), {
    refetchOnWindowFocus: adminRefetchOnFocus,
  });
