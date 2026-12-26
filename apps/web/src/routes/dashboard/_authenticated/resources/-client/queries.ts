import { loadAdminResources } from "@/server/resources/handler";
import { createAdminListQuery } from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminResourcesQuery = createAdminListQuery("resources", "active", loadAdminResources);
