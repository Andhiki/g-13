// The announcement schedule rules for rows already in hand; the browser uses them too.
// schedule-conditions.ts holds their SQL forms, and schedule.test.ts checks every pair
// agrees at the boundaries.

export const announcementStatuses = ["live", "scheduled", "expired", "disabled"] as const;
export type AnnouncementStatus = (typeof announcementStatuses)[number];

type ScheduleWindow = { startsAt: number; endsAt: number | null };

/** A window ends after it starts; an open end never expires. */
export function hasValidScheduleWindow({ startsAt, endsAt }: ScheduleWindow): boolean {
  return endsAt === null || endsAt > startsAt;
}

/** Announcement windows include their start and exclude their end. */
export function isAnnouncementWindowActive(
  startsAt: number,
  endsAt: number | null,
  at: number,
): boolean {
  return startsAt <= at && (endsAt === null || at < endsAt);
}

/** The schedule state shown in admin filters, rows, and the inspector. */
export function resolveAnnouncementStatus(
  row: { enabled: boolean; startsAt: Date; endsAt: Date | null },
  at = Date.now(),
): AnnouncementStatus {
  if (!row.enabled) return "disabled";
  const startsAt = row.startsAt.getTime();
  const endsAt = row.endsAt?.getTime() ?? null;
  if (isAnnouncementWindowActive(startsAt, endsAt, at)) return "live";
  return startsAt > at ? "scheduled" : "expired";
}
