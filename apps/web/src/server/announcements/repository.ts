import { adminSearchColumns } from "../admin/search";
import { announcementSearchFields } from "./schemas";
import {
  and,
  desc,
  eq,
  exists,
  getTableColumns,
  inArray,
  notExists,
  notInArray,
  sql,
  type SQL,
  asc,
} from "drizzle-orm";
import { AnnouncementId, type Announcement } from "@g13/domain/announcements";
import type { UserId } from "@g13/domain/users";
import { announcements } from "@g13/db/schema/announcements";
import type { BatchItem } from "drizzle-orm/batch";
import type { CreateAnnouncementInput, UpdateAnnouncementInput } from "./schemas";
import { enabledAnnouncementOverlapCondition, announcementActiveAtCondition } from "./schedule";
import type { AnnouncementConflict } from "./errors";
import { Database, type DrizzleDatabase } from "../database";

export type AnnouncementWrite = { id: AnnouncementId } | { conflicts: AnnouncementConflict[] };

export const adminAnnouncementSearchColumns = adminSearchColumns(announcementSearchFields, {
  id: announcements.id,
  titleId: announcements.titleId,
  titleEn: announcements.titleEn,
});

export function selectAdminAnnouncements(
  where: SQL | undefined,
  page: { limit: number; offset: number },
) {
  return Database.query(async (db) => {
    return db
      .select()
      .from(announcements)
      .where(where)
      .orderBy(desc(announcements.startsAt), desc(announcements.id))
      .limit(page.limit)
      .offset(page.offset);
  });
}

export function countAdminAnnouncements(
  counts: Record<string, SQL<number>>,
  where: SQL | undefined,
) {
  return Database.query(async (db) => {
    const [result] = await db.select(counts).from(announcements).where(where);
    return result;
  });
}

function announcementValues(input: CreateAnnouncementInput) {
  return {
    variant: input.variant,
    titleId: input.titleId,
    titleEn: input.titleEn,
    bodyId: input.bodyId,
    bodyEn: input.bodyEn,
    ctaHref: input.ctaHref || null,
    ctaOpenInNewTab: Boolean(input.ctaHref) && input.ctaOpenInNewTab,
    ctaLabelId: input.ctaLabelId || null,
    ctaLabelEn: input.ctaLabelEn || null,
    startsAt: new Date(input.startsAt),
    endsAt: input.endsAt === null ? null : new Date(input.endsAt),
    countdownAt: input.countdownAt === null ? null : new Date(input.countdownAt),
    enabled: input.enabled,
  };
}

// Enabling an announcement must leave its window clear of other enabled ones.
// Each write runs in one D1 batch: disable the confirmed conflicts (all or
// none: if any conflict is unconfirmed, every conflict stays enabled), write
// the target only once its window is clear, then report what still conflicts.
async function writeClearOfConflicts(
  db: DrizzleDatabase,
  window: {
    id: AnnouncementId;
    updatedAt: Date;
    startsAt: number | SQL;
    endsAt: number | null | SQL;
    confirmedIds?: readonly AnnouncementId[];
    /** For an existing target: only act while it still exists. */
    target?: SQL;
  },
  write: (clear: SQL) => BatchItem<"sqlite">,
): Promise<AnnouncementWrite | undefined> {
  const condition = enabledAnnouncementOverlapCondition(window.id, window.startsAt, window.endsAt);
  const targetExists = window.target
    ? exists(db.select({ id: announcements.id }).from(announcements).where(window.target))
    : sql`true`;
  // json_each binds the whole confirmed set with one D1 parameter.
  const confirmed = sql`(select value from json_each(${JSON.stringify(window.confirmedIds ?? [])}))`;
  const conflicts = db
    .select({
      id: announcements.id,
      titleEn: announcements.titleEn,
      startsAt: announcements.startsAt,
      endsAt: announcements.endsAt,
    })
    .from(announcements)
    .where(and(targetExists, condition))
    .orderBy(announcements.id);
  const conflictIds = db.select({ id: announcements.id }).from(announcements).where(condition);
  const unconfirmed = db
    .select({ id: announcements.id })
    .from(announcements)
    .where(and(condition, notInArray(announcements.id, confirmed)));
  const disable = db
    .update(announcements)
    .set({ enabled: false, updatedAt: window.updatedAt })
    .where(
      and(targetExists, condition, inArray(announcements.id, confirmed), notExists(unconfirmed)),
    );

  const [, written, remaining] = (await db.batch([
    disable,
    write(notExists(conflictIds)),
    conflicts,
  ])) as [unknown, { id: AnnouncementId }[], AnnouncementConflict[]];
  return written[0] ?? (remaining.length ? { conflicts: remaining } : undefined);
}

export function createAnnouncementRecord(
  input: CreateAnnouncementInput,
  createdById: UserId,
  now: number,
) {
  return Database.query(async (db) => {
    const id = AnnouncementId.make(crypto.randomUUID());
    const values = { ...announcementValues(input), id, createdById };
    if (!input.enabled) {
      await db.insert(announcements).values(values);
      return { id };
    }

    const updatedAt = new Date(now);
    const row: typeof announcements.$inferSelect = { ...values, createdAt: updatedAt, updatedAt };
    const columns = getTableColumns(announcements);
    const parameters = (Object.keys(columns) as (keyof typeof columns)[]).map((key) =>
      sql.param(row[key], columns[key]),
    );
    return writeClearOfConflicts(
      db,
      {
        id,
        updatedAt,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        confirmedIds: input.confirmedConflictIds,
      },
      (clear) =>
        db
          .insert(announcements)
          .select(sql`select ${sql.join(parameters, sql`, `)} where ${clear}`)
          .returning({ id: announcements.id }),
    );
  });
}

export function updateAnnouncementRecord(input: UpdateAnnouncementInput, now: number) {
  return Database.query(async (db) => {
    const { announcementId: id } = input;
    const target = eq(announcements.id, id);
    const updatedAt = new Date(now);
    const update = db.update(announcements).set({ ...announcementValues(input), updatedAt });
    const returning = { id: announcements.id };
    if (!input.enabled) {
      const [updated] = await update.where(target).returning(returning);
      return updated;
    }
    return writeClearOfConflicts(
      db,
      {
        id,
        updatedAt,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        confirmedIds: input.confirmedConflictIds,
        target,
      },
      (clear) => update.where(and(target, clear)).returning(returning),
    );
  });
}

export function setAnnouncementEnabled(
  id: AnnouncementId,
  enabled: boolean,
  now: number,
  confirmedIds?: readonly AnnouncementId[],
) {
  return Database.query(async (db) => {
    const target = eq(announcements.id, id);
    const updatedAt = new Date(now);
    const update = db.update(announcements).set({ enabled, updatedAt });
    const returning = { id: announcements.id };
    if (!enabled) {
      const [updated] = await update.where(target).returning(returning);
      return updated;
    }
    const column = (value: typeof announcements.startsAt | typeof announcements.endsAt) =>
      sql`(${db.select({ value }).from(announcements).where(target)})`;
    return writeClearOfConflicts(
      db,
      {
        id,
        updatedAt,
        startsAt: column(announcements.startsAt),
        endsAt: column(announcements.endsAt),
        confirmedIds,
        target,
      },
      (clear) => update.where(and(target, clear)).returning(returning),
    );
  });
}

export function deleteAnnouncement(announcementId: AnnouncementId) {
  return Database.query(async (db) => {
    const [deleted] = await db
      .delete(announcements)
      .where(eq(announcements.id, announcementId))
      .returning({ id: announcements.id });
    return deleted !== undefined;
  });
}

export type ActiveAnnouncement = Omit<
  Announcement,
  "enabled" | "createdById" | "createdAt" | "updatedAt"
>;

export function listActiveAnnouncements(now: number) {
  return Database.query(async (db): Promise<ActiveAnnouncement[]> => {
    return db
      .select({
        id: announcements.id,
        variant: announcements.variant,
        titleId: announcements.titleId,
        titleEn: announcements.titleEn,
        bodyId: announcements.bodyId,
        bodyEn: announcements.bodyEn,
        ctaHref: announcements.ctaHref,
        ctaOpenInNewTab: announcements.ctaOpenInNewTab,
        ctaLabelId: announcements.ctaLabelId,
        ctaLabelEn: announcements.ctaLabelEn,
        countdownAt: announcements.countdownAt,
        startsAt: announcements.startsAt,
        endsAt: announcements.endsAt,
      })
      .from(announcements)
      .where(and(eq(announcements.enabled, true), announcementActiveAtCondition(now)))
      .orderBy(asc(announcements.startsAt), asc(announcements.id));
  });
}
