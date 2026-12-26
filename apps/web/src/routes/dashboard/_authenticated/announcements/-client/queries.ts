import { loadAdminAnnouncements } from "@/server/announcements/handler";
import { createAdminListQuery } from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminAnnouncementsQuery = createAdminListQuery(
  "announcements",
  "live",
  loadAdminAnnouncements,
);
