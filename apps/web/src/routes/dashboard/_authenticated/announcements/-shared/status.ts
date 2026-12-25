import type { EnumAppearance } from "@/routes/dashboard/_authenticated/-components/EnumBadge";
import type { AnnouncementStatus } from "@/server/announcements/schedule";

export const announcementStatusAppearance = {
  live: { label: "Live", tone: "success" },
  scheduled: { label: "Scheduled", tone: "information" },
  expired: { label: "Expired", tone: "light" },
  disabled: { label: "Disabled", tone: "light" },
} as const satisfies Record<AnnouncementStatus, EnumAppearance>;
