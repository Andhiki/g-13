import { Effect } from "effect";
import { canManageUsers } from "@g13/auth";
import type { createDatabase } from "@g13/db/client";
import {
  ANNOUNCEMENT_ADMIN_ERRORS,
  type AnnouncementAdminResult,
  type AnnouncementWriteResult,
} from "./errors";
import type {
  AnnouncementLifecycleInput,
  CreateAnnouncementInput,
  UpdateAnnouncementInput,
} from "./schemas";
import {
  announcementStatusCondition,
  announcementStatuses,
  hasValidScheduleWindow,
  type AnnouncementStatus,
} from "./schedule";
import { loadAdminList, type AdminListData } from "../admin/list";
import {
  createAnnouncementRecord,
  deleteAnnouncement,
  adminAnnouncementSearchColumns,
  countAdminAnnouncements,
  selectAdminAnnouncements,
  setAnnouncementEnabled,
  updateAnnouncementRecord,
  type AnnouncementWrite,
  listActiveAnnouncements,
  type ActiveAnnouncement,
} from "./repository";

type Database = ReturnType<typeof createDatabase>;
type Actor = { id: string; role?: string | null };

/** Maps a schedule-checked write to its result: missing, conflicting, or done. */
function writeResult<T>(
  write: AnnouncementWrite | undefined,
  data: (written: { id: string }) => T,
): AnnouncementWriteResult<T> {
  if (!write) return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.ANNOUNCEMENT_UNAVAILABLE };
  if ("conflicts" in write) {
    return { data: null, error: "SCHEDULE_CONFLICT", conflicts: write.conflicts };
  }
  return { data: data(write), error: null };
}

export type AnnouncementListData = AdminListData<
  AnnouncementStatus,
  Awaited<ReturnType<typeof selectAdminAnnouncements>>[number]
>;

export async function inspectAnnouncements(
  db: Database,
  actor: Actor,
  offset = 0,
  status: AnnouncementStatus = "live",
  query = "",
  now = new Date(),
): Promise<AnnouncementAdminResult<AnnouncementListData>> {
  // Runs the Effect list loader until this feature moves to Effect.
  const data = await Effect.runPromise(
    loadAdminList(
      {
        canView: canManageUsers,
        statuses: announcementStatuses,
        statusCondition: (tab) => announcementStatusCondition(tab, now.getTime()),
        searchColumns: adminAnnouncementSearchColumns,
        rows: (where, page) => Effect.promise(() => selectAdminAnnouncements(db, where, page)),
        count: (counts, where) => Effect.promise(() => countAdminAnnouncements(db, counts, where)),
      },
      actor,
      { offset, status, query },
    ),
  );
  return data ? { data, error: null } : { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.FORBIDDEN };
}

export async function createAnnouncement(
  db: Database,
  actor: Actor,
  input: CreateAnnouncementInput,
): Promise<AnnouncementWriteResult<{ id: string }>> {
  if (!canManageUsers(actor.role))
    return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.FORBIDDEN };
  if (!hasValidScheduleWindow(input)) {
    return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.INVALID_SCHEDULE };
  }
  return writeResult(await createAnnouncementRecord(db, input, actor.id), ({ id }) => ({ id }));
}

export async function updateAnnouncement(
  db: Database,
  actor: Actor,
  input: UpdateAnnouncementInput,
): Promise<AnnouncementWriteResult<{ announcementId: string }>> {
  if (!canManageUsers(actor.role))
    return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.FORBIDDEN };
  if (!hasValidScheduleWindow(input)) {
    return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.INVALID_SCHEDULE };
  }
  return writeResult(await updateAnnouncementRecord(db, input), () => ({
    announcementId: input.announcementId,
  }));
}

export async function changeAnnouncementLifecycle(
  db: Database,
  actor: Actor,
  input: AnnouncementLifecycleInput,
): Promise<AnnouncementWriteResult<AnnouncementLifecycleInput>> {
  if (!canManageUsers(actor.role))
    return { data: null, error: ANNOUNCEMENT_ADMIN_ERRORS.FORBIDDEN };
  const data = () => ({ announcementId: input.announcementId, action: input.action });
  if (input.action === "delete") {
    return writeResult(
      (await deleteAnnouncement(db, input.announcementId))
        ? { id: input.announcementId }
        : undefined,
      data,
    );
  }
  return writeResult(
    await setAnnouncementEnabled(
      db,
      input.announcementId,
      input.action === "enable",
      input.confirmedConflictIds,
    ),
    data,
  );
}

/** Announcements that are enabled and inside their schedule right now. */
export async function getActiveAnnouncements(
  db: Database,
  now = Date.now(),
): Promise<ActiveAnnouncement[]> {
  return listActiveAnnouncements(db, now);
}
