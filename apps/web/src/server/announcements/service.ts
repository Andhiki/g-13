import type { AnnouncementId } from "@g13/domain/announcements";
import type { Actor } from "@g13/domain/users";
import { Clock, Effect } from "effect";
import { canManageUsers } from "@g13/auth";
import { announcements } from "@g13/db/schema/announcements";
import { hasTableRows, loadAdminList } from "../admin/list";
import { Forbidden } from "../http-failure";
import { AnnouncementUnavailable, InvalidSchedule } from "./errors";
import {
  adminAnnouncementSearchColumns,
  createAnnouncementRecord,
  deleteAnnouncement,
  listActiveAnnouncements,
  selectAdminAnnouncements,
  setAnnouncementEnabled,
  updateAnnouncementRecord,
} from "./repository";
import type { AnnouncementWrite } from "./repository";
import { announcementStatuses, hasValidScheduleWindow } from "./schedule";
import { announcementStatusCondition } from "./schedule-conditions";
import type { AnnouncementStatus } from "./schedule";
import type {
  AnnouncementLifecycleInput,
  CreateAnnouncementInput,
  UpdateAnnouncementInput,
} from "./schemas";

/**
 * A schedule-checked write: its data, or the enabled announcements whose
 * window it overlaps. Conflicts are a normal response the admin confirms.
 */
function writeResult<T>(
  write: AnnouncementWrite | undefined,
  data: (written: { id: AnnouncementId }) => T,
) {
  if (!write) return Effect.fail(new AnnouncementUnavailable());
  if ("conflicts" in write) return Effect.succeed({ conflicts: write.conflicts });
  return Effect.succeed(data(write));
}

export const inspectAnnouncements = Effect.fn("inspectAnnouncements")(function* (
  actor: Actor,
  offset: number = 0,
  status: AnnouncementStatus = "live",
  query: string = "",
) {
  const now = yield* Clock.currentTimeMillis;
  return yield* loadAdminList(
    {
      canView: canManageUsers,
      statuses: announcementStatuses,
      statusCondition: (tab) => announcementStatusCondition(tab, now),
      searchColumns: adminAnnouncementSearchColumns,
      rows: selectAdminAnnouncements,
      hasRows: hasTableRows(announcements),
    },
    actor,
    { offset, status, query },
  );
});

export const createAnnouncement = Effect.fn("createAnnouncement")(function* (
  actor: Actor,
  input: CreateAnnouncementInput,
) {
  if (!canManageUsers(actor.role)) return yield* new Forbidden();
  if (!hasValidScheduleWindow(input)) return yield* new InvalidSchedule();
  return yield* writeResult(
    yield* createAnnouncementRecord(input, actor.id, yield* Clock.currentTimeMillis),
    ({ id }) => ({
      id,
    }),
  );
});

export const updateAnnouncement = Effect.fn("updateAnnouncement")(function* (
  actor: Actor,
  input: UpdateAnnouncementInput,
) {
  yield* Effect.annotateCurrentSpan("announcement.id", input.announcementId);
  if (!canManageUsers(actor.role)) return yield* new Forbidden();
  if (!hasValidScheduleWindow(input)) return yield* new InvalidSchedule();
  return yield* writeResult(
    yield* updateAnnouncementRecord(input, yield* Clock.currentTimeMillis),
    () => ({
      announcementId: input.announcementId,
    }),
  );
});

export const changeAnnouncementLifecycle = Effect.fn("changeAnnouncementLifecycle")(function* (
  actor: Actor,
  input: AnnouncementLifecycleInput,
) {
  yield* Effect.annotateCurrentSpan("announcement.id", input.announcementId);
  if (!canManageUsers(actor.role)) return yield* new Forbidden();
  const eventPayload = () => ({ announcementId: input.announcementId, action: input.action });
  if (input.action === "delete") {
    const deleted = yield* deleteAnnouncement(input.announcementId);
    return yield* writeResult(deleted ? { id: input.announcementId } : undefined, eventPayload);
  }
  const write = yield* setAnnouncementEnabled(
    input.announcementId,
    input.action === "enable",
    yield* Clock.currentTimeMillis,
    input.confirmedConflictIds,
  );
  return yield* writeResult(write, eventPayload);
});

/** Announcements that are enabled and inside their schedule right now. */
export const getActiveAnnouncements = Effect.flatMap(
  Clock.currentTimeMillis,
  listActiveAnnouncements,
);
