import type { AnnouncementStatus } from "@/server/announcements/schemas";
import { loadAdminAnnouncements } from "@/server/announcements/handler";
import { createAdminListQuery } from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminAnnouncementsQuery = createAdminListQuery<
  AnnouncementStatus,
  Awaited<ReturnType<typeof loadAdminAnnouncements>>
>("announcements", "live", loadAdminAnnouncements);
