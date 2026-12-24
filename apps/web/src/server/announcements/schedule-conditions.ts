import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { announcements } from "@g13/db/schema/announcements";
import type { AnnouncementStatus } from "./schedule";

// The SQL forms of the rules in schedule.ts, apart so the browser does not load Drizzle.

export function announcementActiveAtCondition(at: number): SQL {
  return sql`${announcements.startsAt} <= ${at} and (${announcements.endsAt} is null or ${announcements.endsAt} > ${at})`;
}

export function announcementStatusCondition(status: AnnouncementStatus, at: number): SQL {
  switch (status) {
    case "live":
      return sql`${announcements.enabled} = true and ${announcementActiveAtCondition(at)}`;
    case "scheduled":
      return sql`${announcements.enabled} = true and ${announcements.startsAt} > ${at}`;
    case "expired":
      return sql`${announcements.enabled} = true and ${announcements.endsAt} is not null and ${announcements.endsAt} <= ${at}`;
    case "disabled":
      return sql`${announcements.enabled} = false`;
  }
}

/** Other enabled announcements whose windows overlap this one. Only one may be live at a time. */
export function enabledAnnouncementOverlapCondition(
  id: string,
  startsAt: number | SQL,
  endsAt: number | null | SQL,
): SQL {
  return sql`${announcements.id} <> ${id}
    and ${announcements.enabled} = true
    and (${endsAt} is null or ${announcements.startsAt} < ${endsAt})
    and (${announcements.endsAt} is null or ${announcements.endsAt} > ${startsAt})`;
}
