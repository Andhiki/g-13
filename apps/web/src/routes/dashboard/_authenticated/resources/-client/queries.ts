import type { ResourceStatus } from "@/server/resources/schemas";
import { loadAdminResources } from "@/server/resources/handler";
import { createAdminListQuery } from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminResourcesQuery = createAdminListQuery<
  ResourceStatus,
  Awaited<ReturnType<typeof loadAdminResources>>
>("resources", "active", loadAdminResources);
