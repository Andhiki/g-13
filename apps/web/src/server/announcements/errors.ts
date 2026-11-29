import type { Announcement } from "@g13/domain/announcements";
import { Schema } from "effect";

export type AnnouncementConflict = Pick<Announcement, "id" | "titleEn" | "startsAt" | "endsAt">;

/** The announcement is missing or no longer in a state that allows the action. */
export class AnnouncementUnavailable extends Schema.TaggedError<AnnouncementUnavailable>()(
  "AnnouncementUnavailable",
  {},
) {
  readonly status = 409;
  readonly code = "ANNOUNCEMENT_UNAVAILABLE";
}

/** The announcement would expire before it starts. */
export class InvalidSchedule extends Schema.TaggedError<InvalidSchedule>()("InvalidSchedule", {}) {
  readonly status = 400;
  readonly code = "INVALID_SCHEDULE";
}
